import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathEnv} from './agents.mjs';

// Query the account endpoint only. No thread, turn or prompt.
async function codexUsage(command,cwd,signal) {
  const child=spawn(command,['app-server'],{cwd,env:pathEnv,stdio:['pipe','pipe','ignore'],signal});
  child.stdin.on('error',()=>{});
  let failure;
  child.on('error',error=>{failure=error;});
  const send=message=>child.stdin.write(JSON.stringify(message)+'\n');
  try {
    send({id:1,method:'initialize',params:{clientInfo:{name:'relay',version:'1.0.0'}}});
    for await(const line of createInterface({input:child.stdout})) {
      const msg=JSON.parse(line);
      if(msg.error) throw Error('Account query failed.');
      if(msg.id===1) {
        send({method:'initialized'});
        send({id:2,method:'account/rateLimits/read',params:{}});
      } else if(msg.id===2) return msg.result;
    }
    throw failure || Error('No quota response.');
  } finally { child.stdin.end(); child.kill(); }
}

export function quotaWindows(provider,raw) {
  const windows=[];
  const add=(name,period,remaining,reset)=>{
    if(Number.isFinite(remaining) && remaining>=0 && remaining<=100)
      windows.push({name,period,remaining:Math.round(remaining*1e6)/1e6,reset:reset||null});
  };
  if(provider==='codex'){
    for(const key of ['primary','secondary']){
      const w=raw.rateLimits?.[key];
      if(!Number.isFinite(w?.usedPercent)) continue;
      const duration=w.windowDurationMins;
      add(key,duration===300?'5h':duration===10080?'weekly':duration+'m',100-w.usedPercent,
        w.resetsAt?new Date(w.resetsAt*1000).toISOString():null);
    }
  } else if(provider==='claude' && raw.local_command==='usage' && raw.num_turns===0) {
    for(const line of raw.result.split('\n')){
      const m=line.match(/^(Current session|Current week \(all models\)):\s*([\d.]+)% used/i);
      if(m) add(m[1],/session/i.test(m[1])?'5h':'weekly',100-Number(m[2]),line.match(/resets? (.+)$/i)?.[1]);
    }
  } else if(provider==='antigravity'){
    for(const group of raw.command?.data?.groups??[]) for(const b of group.buckets??[]){
      if(Number.isFinite(b.remaining_fraction))
        add(group.name,b.window==='weekly'?'weekly':/^(5h|five_hour|five_hours)$/.test(b.window)?'5h':b.window,
          b.remaining_fraction*100,b.reset_time);
    }
  }
  return windows;
}

export function quotaReport({provider,period,minimum},windows,reason) {
  if(!minimum.trim() || !Number.isFinite(+minimum) || +minimum<0 || +minimum>100) throw Error('Minimum quota must be 0–100%.');
  const limit=windows.filter(w=>period==='lowest'||w.period===period).sort((a,b)=>a.remaining-b.remaining)[0];
  return {kind:'json',value:{provider,period,minimum:+minimum,checkedAt:new Date().toISOString(),
    known:!!limit,remaining:limit?.remaining??null,available:limit?limit.remaining>=+minimum:null,
    reset:limit?.reset??null,windows,...(!limit && {reason:reason||'No percentage for this window. Check the provider CLI and sign-in.'})}};
}

export async function readQuota(run,agent,provider,signal) {
  if(!agent?.enabled || agent.driver!==provider) throw Error('Provider unavailable.');
  const cwd=await mkdtemp(join(tmpdir(),'relay-usage-'));
  try {
    const timeout=20000;
    const raw=provider==='codex' ? await codexUsage(agent.command,cwd,AbortSignal.any([signal,AbortSignal.timeout(timeout)])) :
      JSON.parse(await run(agent.command,provider==='antigravity'?['usage','--json']:
        ['-p','--output-format','json','--no-session-persistence','--setting-sources','user','--strict-mcp-config','--tools','','--','/usage'],
        {cwd,signal,timeout}));
    return quotaWindows(provider,raw);
  } finally { await rm(cwd,{recursive:true,force:true}); }
}
