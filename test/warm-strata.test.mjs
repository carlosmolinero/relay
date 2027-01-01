import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {definitions} from '../agents.mjs';
import {workflowServices, stopLocalServer, closeLocalServers, useLocalServer} from '../services.mjs';

test('Strata starts lazily, stays warm, restarts after Stop, and leaves external servers alone', async t=>{
  const external=createServer((req,res)=>res.end('external'));
  external.listen(0,'127.0.0.1');
  await once(external,'listening');
  const {port}=external.address();
  const url='http://127.0.0.1:'+port;
  const launcher={url,keepAlive:true,command:process.execPath,args:['-e',
    "require('node:http').createServer((req,res)=>res.end(String(process.pid))).listen("+port+",'127.0.0.1')"]};
  const type='test-warm-strata';
  definitions.set(type,{enabled:true,driver:'strata',launchers:{local:launcher}});
  const node={type,config:{launcher:'local',mode:'direct'}};
  const services=workflowServices([node,node,node],process.cwd(),new AbortController().signal);
  const check=async()=>await (await fetch(url+'/health')).text();
  t.after(async()=>{
    external.close();
    await services.close();
    await closeLocalServers();
    definitions.delete(type);
  });
  await services.start(node,5000);
  await services.release(node);
  assert.equal(await stopLocalServer(type,'local'),false);
  assert.equal(await check(),'external');
  await new Promise(resolve=>external.close(resolve));
  await assert.rejects(check);
  await services.start(node,5000);
  await services.release(node);
  const first=await check();
  await useLocalServer(url,()=>assert.rejects(stopLocalServer(type,'local'),/in use/));
  assert.equal(await stopLocalServer(type,'local'),true);
  await assert.rejects(check);
  await services.start(node,5000);
  await services.release(node);
  assert.notEqual(await check(),first);
  await closeLocalServers();
  await assert.rejects(check);
});
