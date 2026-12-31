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
const run=(root,speech)=>executeWorkflow(graph,root,null,{},undefined,undefined,{message:'Buenos días.',speech});
test('muting speech skips synthesis and playback but returns text',async()=>{
  const result=await run(process.cwd(),false);
  assert.equal(result.steps.find(s=>s.nodeId==='reply').output,'Buenos días.');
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

test('retired voices keep language and connections',()=>{
  for (const [type,model,next,voice] of [
    ['kokoro','bf_emma','phonon','Freya'],['kokoro','af_heart','phonon','Everly'],
    ['kokoro','em_alex','piper','es_ES-davefx-medium'],['piper','en_US-lessac-medium','phonon','Everly']
  ]) {
    const project=validateProject({...graph,nodes:nodes.map(n=>n.type==='piper'?{...n,type,config:{model}}:n)});
    assert.equal(project.nodes[2].type,next);
    assert.equal(project.nodes[2].config.model,voice);
    assert.deepEqual(project.edges,graph.edges);
  }
});

for (const [type, message, count] of [
  ['phonon','Good morning. How are you today?',15],
  ['piper','¡Buenos días! ¿Cómo estás hoy?',1]
]) {
  test(type+' offline voice catalogue through Play Audio',{skip:process.env.RELAY_TEST_VOICES!=='1'},async t=>{
    const root=await mkdtemp(join(tmpdir(),'relay-voices-'));
    t.after(()=>rm(root,{recursive:true,force:true}));
    const voices=Object.keys(definitions.get(type).voices);
    assert.equal(type==='phonon'?voices.length-5:voices.length,count);
    for(const model of voices) {
      const project=validateProject({...graph,nodes:nodes.map(n=>n.type==='piper'?{...n,type,config:{model}}:n)});
      const result=await executeWorkflow(project,root,null,{},undefined,undefined,{message});
      assert.equal(result.status,'success',model+' '+JSON.stringify(result.steps));
      const {bytes}=await readWave(root,result.steps.at(-1).output.path);
      assert.ok(bytes.length>1000 && bytes.toString('ascii',36,40)==='data',model);
    }
  });
}

test('legacy Spanish nodes keep their wiring and use DaveFX',()=>{
  const project=validateProject({...graph,nodes:nodes.map(n=>n.type==='piper'?
    {...n,type:'kitten-pico-es',config:{model:'Mateo'}}:n)});
  assert.equal(project.nodes[2].type,'piper');
  assert.equal(project.nodes[2].config.model,'es_ES-davefx-medium');
  assert.deepEqual(project.edges,graph.edges);
});
