import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('Codex trust requires a fresh review and stays local until revoked',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'relay-approval-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  process.env.RELAY_LOCAL_AGENTS_DIR=dir;
  const command=join(dir,'fake-cli'),file=join(dir,'codex.json');
  const existing={command,model:'example',trustedMcpServers:{old:{command:process.execPath,args:[]}}};
  await writeFile(file,JSON.stringify(existing));
  const name='mine';
  const set=async args=>{
    const server={name,enabled:true,transport:{type:'stdio',command:process.execPath,args}};
    const extra={...server,name:'remote',transport:{type:'http',url:'https://example.org'}};
    await writeFile(command,`#!/bin/sh
if [ "$2" = list ]; then echo '${JSON.stringify([server,extra])}'; else echo '${JSON.stringify(server)}'; fi
`,{mode:0o700});
  };
  await set(['private-arg']);
  const {trustRequest}=await import('../mcp-trust.mjs');
  const {managerList}=await import('../agents.mjs');
  const call=(action,token)=>trustRequest({action,name,token});
  const list=await call('list');
  assert.ok(!JSON.stringify(list).includes('private-arg'));
  assert.equal(list.servers.find(s=>s.name==='remote').eligible,false);
  await assert.rejects(trustRequest({action:'add',name,command:process.execPath,args:[]}),/already exists/);
  assert.match(list.servers.find(s=>s.name==='remote').reason,/transport/);
  await assert.rejects(call('trust','bad'),/expired/);
  const review=await call('review');
  await set(['changed']);
  await assert.rejects(call('trust',review.token),/changed/);
  const fresh=await call('review');
  await call('trust',fresh.token);
  assert.deepEqual(JSON.parse(await readFile(file)).trustedMcpServers.mine.args,['changed']);
  assert.ok((await call('list')).servers.find(s=>s.name===name).matched);
  assert.ok(!JSON.stringify(managerList('agents')).includes('trustedMcpServers'));
  await assert.rejects(call('trust',fresh.token));
  await call('revoke');
  assert.deepEqual(JSON.parse(await readFile(file)),existing);
});
