import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {validateProject,executeWorkflow} from '../runners.mjs';
import {types} from '../src/workflow.js';

function quietWav(samples) {
  const b=Buffer.alloc(44+samples*2);
  b.write('RIFF'); b.writeUInt32LE(b.length-8,4); b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16); b.writeUInt16LE(1,20); b.writeUInt16LE(1,22);
  b.writeUInt32LE(16000,24); b.writeUInt32LE(32000,28); b.writeUInt16LE(2,32);
  b.writeUInt16LE(16,34); b.write('data',36); b.writeUInt32LE(samples*2,40);
  return b;
}
for(const id of ['cohere-nano','whisper']) test(id+' drops empty and silent audio before chat',{
  skip:!!types[id].problem
},async t=>{
  const root=await mkdtemp(join(tmpdir(),'relay-silence-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const ids=['microphone',id,'chat','reply'];
  const project=validateProject({name:'Quiet',description:'',nodes:ids.map(type=>({
    type,id:type,name:type,x:0,y:0,config:{path:'quiet.wav'}
  })),edges:['audio','external','value'].map((input,i)=>({id:input,input,source:ids[i],target:ids[i+1]}))});
  const click=quietWav(16000);
  click.writeInt16LE(18000,500);
  for(const bytes of [Buffer.alloc(0),quietWav(0),quietWav(32000),click]){
    await writeFile(join(root,'quiet.wav'),bytes);
    let received=false;
    const run=await executeWorkflow(project,root,null,{},undefined,undefined,{received(){received=true;}});
    assert.equal(run.status,'success',JSON.stringify(run.steps));
    assert.equal(run.steps[1].noSpeech,true);
    assert.equal(run.steps.at(-1).status,'skipped');
    assert.equal(received,false);
  }
});
