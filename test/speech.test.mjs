import {paths} from '../paths.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {validateProject, executeWorkflow, readWave} from '../runners.mjs';
import {definitions} from '../agents.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {existsSync} from 'node:fs';

const nodes=['chat','reply','piper','playback'].map(type=>({type,id:type,name:'',x:0,y:0,config:{}}));
const edges=['value','prompt','audio'].map((input,i)=>({id:input,input,source:i===2?'piper':'chat',target:nodes[i+1].id}));
const graph=validateProject({name:'Speech',description:'',nodes,edges,groups:[]});
const run=(root,speech)=>executeWorkflow(graph,root,null,{},undefined,undefined,{message:'Hello there.',speech});
test('muting speech skips synthesis and playback but returns text',async()=>{
  const result=await run(process.cwd(),false);
  assert.equal(result.steps.find(s=>s.nodeId==='reply').output,'Hello there.');
  for(const id of ['piper','playback']) assert.equal(result.steps.find(s=>s.nodeId===id).status,'skipped');
});
const agent=definitions.get('piper');
test('Piper produces playable local speech',{skip:!agent || !existsSync(agent.voices[agent.model])}, async t=>{
  const root=await mkdtemp(join(tmpdir(),'relay-speech-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const result=await run(root,true);
  assert.equal(result.status,'success',JSON.stringify(result.steps));
  const {bytes}=await readWave(root,result.steps.find(s=>s.nodeId==='playback').output.path);
  assert.ok(bytes.length>1000);
});

const phonon = definitions.get('phonon');
test('Phonon uses named voices and produces offline WAV audio', {
  skip: !existsSync(join(paths.runtimes,'phonon/hf/hub/models--gradium--phonon-31m-en'))
}, async t=>{
  const root=await mkdtemp(join(tmpdir(),'relay-phonon-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  assert.equal(phonon.voices.Everly,'Everly');
  const speechGraph=validateProject({...graph,nodes:nodes.map(n=>n.type==='piper'?{...n,type:'phonon'}:n)});
  const result=await executeWorkflow(speechGraph,root,null,{},undefined,undefined,{message:'Welcome to Relay.'});
  assert.equal(result.status,'success',JSON.stringify(result.steps));
  const {bytes}=await readWave(root,result.steps.find(s=>s.nodeId==='playback').output.path);
  assert.ok(bytes.length>1000);
});
