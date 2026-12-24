import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('local categories follow enabled definitions without changing ports or driver defaults', async t=>{
  const dir=await mkdtemp(join(tmpdir(),'relay-categories-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  process.env.RELAY_LOCAL_AGENTS_DIR=dir;
  const {manageDefinition,managerList}=await import('../agents.mjs');
  const {types,inputs,libraryCategories}=await import('../src/workflow.js');
  const groups=()=>libraryCategories(Object.entries(types).filter(([,type])=>type.enabled!==false));
  const edit=(id,config)=>manageDefinition({id,kind:'agents',action:'save',config});
  const originals=managerList('agents');
  const config=id=>originals.find(row=>row.id===id).config;
  const ports=inputs({type:'codex'});
  assert.equal(types.codex.group,'Agents');
  for(const id of ['codex','whisper']) edit(id,{...config(id),category:'  3D models  '});
  assert.equal(groups().filter(g=>g==='3D models').length,1);
  assert.deepEqual(inputs({type:'codex'}),ports);
  edit('codex',{...config('codex'),category:'3D models',enabled:false});
  assert.ok(groups().includes('3D models'));
  edit('whisper',{...config('whisper'),category:''});
  assert.equal(types.whisper.group,'Audio models');
  assert.ok(!groups().includes('3D models'));
  for(const category of [12,'a\nb','x'.repeat(61)]) assert.throws(()=>edit('whisper',{...config('whisper'),category}),/Category/);
});
