import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { executeWorkflow, validateProject } from '../runners.mjs';
import { definitions } from '../agents.mjs';
import { asText } from '../src/workflow.js';

test('JSON passes through Preview and Save without treating data as file references', { skip: process.platform === 'win32' }, async t => {
  const root = await mkdtemp(join(tmpdir(), 'relay-json-'));
  const original = definitions.get('codex');
  const command = join(root, 'model');
  t.after(async () => {
    definitions.set('codex', original);
    await rm(root, { recursive:true, force:true });
  });
  definitions.set('codex', {...original,command,enabled:true,trustedMcpServers:{}});
  const data = {kind:'file',path:'missing.png',rooms:['hall','kitchen']};
  await writeFile(command, "#!/bin/sh\ncat >/dev/null\necho '"+JSON.stringify(data)+"'\n", {mode:0o700});
  const nodes = [['text',{text:'List rooms'}],['codex',{outputType:'json'}],['preview',{}],['save',{}]]
    .map(([type,config],i)=>({id:'n'+i,name:type,type,config,x:0,y:0}));
  const edges = [[0,1,'prompt'],[1,2,'value'],[1,3,'value']]
    .map(([a,b,input],i)=>({id:'w'+i,source:'n'+a,target:'n'+b,input}));
  const project = validateProject({name:'Test',description:'',nodes,edges});
  const run = await executeWorkflow(project,root);
  assert.equal(run.status,'success');
  assert.deepEqual(run.steps[2].output,{kind:'json',value:data});
  assert.equal(asText(run.steps[2].output),JSON.stringify(data));
  assert.deepEqual(JSON.parse(await readFile(join(root,'result.json'),'utf8')),data);
  await writeFile(command,'#!/bin/sh\necho invalid\n');
  const invalid = await executeWorkflow(project,root);
  assert.match(invalid.steps[1].message,/invalid JSON/);
  assert.equal(invalid.steps[3].status,'skipped');
});
