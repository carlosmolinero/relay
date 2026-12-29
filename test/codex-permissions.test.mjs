import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

test('Codex chat scopes resumed sessions by web and shell permissions',{skip:process.platform==='win32'},async t=>{
  const root=await mkdtemp(join(tmpdir(),'relay-permissions-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  process.env.RELAY_LOCAL_AGENTS_DIR=root;
  const command=join(root,'mock.mjs');
  await writeFile(join(root,'codex.json'),JSON.stringify({command}));
  await writeFile(command,`#!/usr/bin/env node
import {createInterface} from 'node:readline';
const send=data=>console.log(JSON.stringify(data));
let info;
for await (const line of createInterface({input:process.stdin})) {
  const {id,method,params}=JSON.parse(line);
  if(id===1) send({id,result:{}});
  if(id===2) {
    const threadId=params.threadId || crypto.randomUUID();
    info={method,threadId,sandbox:params.sandbox,args:process.argv.slice(2)};
    send({id,result:{thread:{id:threadId}}});
  }
  if(id===3) {
    const threadId=info.threadId;
    send({method:'item/completed',params:{threadId,item:{type:'agentMessage',text:JSON.stringify(info)}}});
    send({method:'turn/completed',params:{threadId,turn:{status:'completed'}}});
  }
}`,{mode:0o700});
  const {executeWorkflow,validateProject}=await import('../runners.mjs');
  const conversation=crypto.randomUUID();
  async function run(config) {
    const project=validateProject({name:'Chat',description:'',groups:[],
      nodes:['chat','codex'].map(type=>({type,id:type,x:0,y:0,name:'',config:type==='chat'?{}:{reuseSession:true,...config}})),
      edges:[{id:'p',source:'chat',target:'codex',input:'prompt'}]});
    const result=await executeWorkflow(project,root,null,{},undefined,undefined,{message:'Test',conversation});
    assert.equal(result.status,'success',JSON.stringify(result.steps));
    return JSON.parse(result.steps.at(-1).output);
  }
  const first=await run({});
  assert.equal(first.sandbox,'read-only');
  assert.ok(first.args.includes('web_search="cached"'));
  const live=await run({webSearch:'live'});
  assert.equal(live.method,'thread/start');
  assert.ok(live.args.includes('web_search="live"'));
  const net=await run({webSearch:'live',internetAccess:true});
  assert.equal(net.method,'thread/start');
  assert.equal(net.sandbox,undefined);
  assert.ok(net.args.some(arg=>arg.endsWith('.network.enabled=true')));
  const back=await run({});
  assert.equal(back.method,'thread/resume');
  assert.equal(back.threadId,first.threadId);
});
