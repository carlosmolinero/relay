import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, writeFile, rm, readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {join,delimiter} from 'node:path';
import {tmpdir} from 'node:os';

test('discovery checks only supported agents without launching, saving or granting trust',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'relay-discover-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  process.env.RELAY_LOCAL_AGENTS_DIR=dir;
  process.env.PATH=dir+delimiter+process.env.PATH;
  const marker=join(dir,'ran');
  const cli=join(dir,'claude');
  await writeFile(cli,'#!/bin/sh\ntouch "'+marker+'"\ncat >/dev/null\necho \'{"type":"result","subtype":"success","result":"hello"}\'\n',{mode:0o700});
  const {discoverAgent}=await import('../discovery.mjs');
  const {setupPreference,manageDefinition}=await import('../agents.mjs');
  const {validateProject,executeWorkflow}=await import('../runners.mjs');
  assert.deepEqual(setupPreference(),{id:''});
  assert.throws(()=>discoverAgent('../claude'));
  assert.throws(()=>discoverAgent('constructor'));
  assert.throws(()=>setupPreference('unknown'));
  const found=discoverAgent('claude');
  assert.equal(found.paths[0],cli);
  assert.equal(found.existing,true);
  assert.equal(found.config.driver,'claude');
  assert.ok(!existsSync(join(dir,'claude.json')));
  assert.equal(discoverAgent('gemini').config.command,'gemini');
  assert.equal(discoverAgent('codex').config.trustedMcpServers,undefined);
  manageDefinition({kind:'agents',id:'claude',action:'save',config:{...found.config,command:cli}});
  assert.equal(discoverAgent('claude').existing,true);
  setupPreference('claude');
  assert.deepEqual(JSON.parse(await readFile(join(dir,'settings','setup.json'))),{id:'claude'});
  assert.equal(existsSync(marker),false);
  const graph=validateProject({name:'Test',description:'',nodes:['text','claude'].map(type=>({
    type,id:type,name:type,x:0,y:0,config:type==='text'?{text:'hello'}:{model:'demo'}
  })),edges:[{id:'a',source:'text',target:'claude',input:'prompt'}]});
  const result=await executeWorkflow(graph,dir);
  assert.equal(result.steps.at(-1).output,'hello');
  setupPreference('');
  assert.deepEqual(setupPreference(),{id:''});
});
