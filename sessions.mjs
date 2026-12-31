import {createHash,randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {join} from 'node:path';
import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import {createInterface} from 'node:readline';
import {pathEnv} from './agents.mjs';

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

// Project files never select a native session. The browser only carries a Relay UUID.
export async function sessionFor(root,conversation,scope) {
  if (!uuid.test(conversation)) throw new Error('Invalid Relay conversation ID.');
  const key=createHash('sha256').update(JSON.stringify([conversation,...scope])).digest('hex');
  const dir=join(root,'.relay','sessions');
  await mkdir(dir,{recursive:true,mode:0o700});
  const file=join(dir,key+'.json');
  let id;
  try { id=JSON.parse(await readFile(file,'utf8')).id; }
  catch(error) { if(error.code!=='ENOENT') throw error; }
  if(id && !uuid.test(id)) throw new Error('Invalid stored agent session.');
  return {id,dir,async save(next){
    if (!uuid.test(next) || (id && id!==next)) throw new Error('Agent returned a different session.');
    if (id) return;
    const tmp=file+'.'+randomUUID();
    await writeFile(tmp,JSON.stringify({id:next}),{mode:0o600});
    await rename(tmp,file);
  }};
}

export async function piChat(run,command,args,options,session,notify,sharedPiMemory=false) {
  const id=session.id || randomUUID();
  let final,header,thinking=false;
  const flags=session.ephemeral ? ['--no-session'] : ['--session-dir',join(session.dir,'pi'),'--session-id',id];
  await run(command,['--print','--mode','json',...flags,...args],{
    ...options,
    // Shared mode inherits Pi's usual MEMORY_DB or the extension's default.
    env:sharedPiMemory ? options.env : {...options.env,MEMORY_DB:session.ephemeral?':memory:':join(session.dir,id+'.db')},
    onLine(line){
      if(!line.startsWith('{')) return;
      const event=JSON.parse(line);
      if(event.type==='session') header=event.id;
      if(event.type==='session') notify?.({phase:session.id?'Resuming Pi session':'Starting Pi session'});
      if(event.type==='turn_start') notify?.({phase:'Waiting for model'});
      if(event.type==='auto_compaction_start') notify?.({phase:'Compacting context'});
      if(event.type==='auto_retry_start') notify?.({phase:'Retrying request'});
      if(event.type==='tool_execution_start' || event.type==='tool_execution_end') {
        notify?.({tool:{id:event.toolCallId,name:event.toolName,done:event.type==='tool_execution_end',
          failed:Boolean(event.isError),duration:event.durationMs}});
      }
      const part=event.assistantMessageEvent;
      if(part?.type==='thinking_start' || part?.type==='thinking_delta') {
        if(!thinking) notify?.({thinking:true});
        thinking=true;
      }
      if(part?.type==='thinking_end' || part?.type==='text_delta' || event.type==='message_end') thinking=false;
      if(part?.type==='toolcall_start') notify?.({phase:'Preparing tool call'});
      if(part?.type==='text_delta') notify?.({delta:part.delta});
      if(event.type==='message_end' && event.message.role==='assistant') final=event.message;
    }
  });
  if(!session.ephemeral && header!==id) throw new Error('Pi did not open the requested session.');
  if(!final || ['error','aborted'].includes(final.stopReason)) throw new Error(final?.errorMessage || 'Pi did not complete its response.');
  const text=final.content.filter(c=>c.type==='text').map(c=>c.text).join('').trim();
  if(!text) throw new Error('No text returned by Pi.');
  if (Number.isFinite(final.usage?.cacheRead)) {
    notify?.({timings:{cache_n:final.usage.cacheRead,prompt_n:final.usage.input}});
  }
  if (!session.ephemeral) await session.save(id);
  return text;
}

// The standard CLI's stdio app-server provides token deltas and explicit thread IDs.
export async function codexChat(command,{cwd,sandbox,model,prompt,overrides=[],system,signal,session,notify,schema}) {
  signal.throwIfAborted();
  const child=spawn(command,['app-server',...overrides],{cwd,env:pathEnv,stdio:['pipe','pipe','pipe'],signal});
  let stderr='',threadId,answer='',partial='',failure;
  child.stderr.setEncoding('utf8').on('data',s=>{stderr=(stderr+s).slice(-2000);});
  child.on('error',error=>{failure=error;});
  child.stdin.on('error',()=>{});
  const send=message=>child.stdin.write(JSON.stringify(message)+'\n');
  const request=(id,method,params)=>send({id,method,params});
  const lines=createInterface({input:child.stdout});
  try {
    request(1,'initialize',{clientInfo:{name:'relay',title:'Relay',version:'1.0.0'}});
    for await(const line of lines) {
      signal.throwIfAborted();
      const {id,method,params,result,error}=JSON.parse(line);
      if(error) throw new Error(error.message);
      if(method && id!=null) {
        send({id,error:{code:-32601,message:'Interactive requests unavailable in Relay.'}});
      } else if(id===1) {
        send({method:'initialized'});
        notify?.({phase:session.id?'Resuming Codex thread':'Starting Codex thread'});
        request(2,session.id?'thread/resume':'thread/start',{
          cwd,sandbox,...(system && {developerInstructions:system}),...(session.ephemeral && {ephemeral:true}),...(model && {model}),
          ...(session.id && {threadId:session.id,excludeTurns:true})
        });
      } else if(id===2) {
        threadId=result.thread.id;
        if(!uuid.test(threadId) || (session.id && threadId!==session.id)) throw new Error('Codex thread mismatch.');
        request(3,'turn/start',{threadId,input:[{type:'text',text:prompt,text_elements:[]}],outputSchema:schema});
      } else if(threadId && params?.threadId===threadId) {
        if(method==='item/started' || method==='item/completed') {
          const activity=codexActivity(params.item,method==='item/completed');
          if(activity) notify?.(activity);
        }
        if(method==='item/agentMessage/delta') {
          partial+=params.delta;
          notify?.({delta:params.delta,itemId:params.itemId});
        } else if(method==='item/completed' && params.item.type==='agentMessage') {
          answer=params.item.text;
        } else if(method==='turn/completed') {
          if(params.turn.status!=='completed') throw new Error(params.turn.error?.message || 'Codex turn failed.');
          if(!(answer || partial).trim()) throw new Error('Codex returned no reply.');
          if (!session.ephemeral) await session.save(threadId);
          return (answer || partial).trim();
        }
      }
    }
    throw signal.reason || failure || new Error(stderr || 'Codex disconnected.');
  } finally {
    lines.close();
    child.stdin.end();
    if(child.exitCode===null) child.kill();
  }
}

// Whitelist display metadata. Never pass tool payloads or reasoning text to the UI.
export function codexActivity(item,done) {
  if(item.type==='reasoning') return done ? null : {thinking:true};
  const names={
    commandExecution:'Shell command',fileChange:'File edit',webSearch:'Web search',
    mcpToolCall:[item.server,item.tool].filter(Boolean).join(' · ') || 'MCP tool',
    dynamicToolCall:item.tool || 'Tool',imageGeneration:'Image generation',
    imageView:'View image',collabAgentToolCall:'Agent task',contextCompaction:'Context compaction'
  };
  if(!Object.hasOwn(names,item.type)) return null;
  return {tool:{id:item.id,name:names[item.type],done,duration:item.durationMs,
    failed:['failed','declined'].includes(item.status) || item.success===false || (item.exitCode!=null && item.exitCode!==0)}};
}
