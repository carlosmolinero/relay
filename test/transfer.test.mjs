import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {transferGraph,importName} from '../src/workflow.js';
import {saveProject,readProject} from '../projects.mjs';

const graph={name:'Plan',description:'Shared',nodes:[
  {type:'text',name:'Request',config:{text:'Draw'},x:0,y:0,id:'a'},
  {type:'chat',name:'Chat',config:{},x:50,y:10,id:'b'},
  {type:'file',name:'Source',config:{path:'../ref.png',mode:'path'},x:20,y:10,id:'c'},
  {type:'microphone',name:'Mic',config:{path:'private.webm'},x:120,y:10,id:'d'}
],edges:[{id:'ab',source:'a',target:'b',input:'runMessage'}],groups:[],chat:{message:'private'}};

test('export isolates local data and honours path selection',()=>{
  const exported=transferGraph(graph);
  assert(!('chat' in exported));
  assert.equal(exported.nodes[3].config.path,'');
  assert.equal(exported.nodes[2].config.path,'../ref.png');
  assert.equal(transferGraph(graph,true).nodes[2].config.path,'');
  assert.equal(graph.nodes[3].config.path,'private.webm');
  assert.throws(()=>transferGraph({name:'invalid'}));
  assert.equal(importName('Plan',[{name:'plan',file:'plan.relay.json'}]),'Plan (2)');
});
test('native transfer round trip, validation and duplicate protection',async()=>{
  const root=await mkdtemp(join(tmpdir(),'relay-share-'));
  try{
    const copy=transferGraph(JSON.parse(JSON.stringify(transferGraph(graph))));
    const {file}=await saveProject(root,copy,undefined,true);
    const loaded=await readProject(root,file);
    assert.deepEqual(loaded.edges,graph.edges);
    assert.equal(loaded.nodes[0].config.text,'Draw');
    await assert.rejects(saveProject(root,{...copy,description:'modified'},undefined,true),/already exists/);
    await assert.rejects(saveProject(root,{...copy,name:'Broken',edges:[{}]},undefined,true));
    assert.deepEqual(await readProject(root,file),loaded);
  }finally{await rm(root,{recursive:true,force:true})}
});
