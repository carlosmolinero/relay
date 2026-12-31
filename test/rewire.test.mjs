import test from 'node:test';
import assert from 'node:assert/strict';
import {insertOnWire,planConnection,types} from '../src/workflow.js';
import {validateProject,executeWorkflow} from '../runners.mjs';

const node=(id,type,config={})=>({id,type,name:'',config,x:0,y:0});
const wire=(source,target,input='value')=>({id:source+'-'+target,source,target,input});
function graph(extra=[],edges=[]) {
  return {name:'Wiring',description:'',groups:[],
    nodes:[node('a','text',{text:'**Hello**'}),node('b','preview'),...extra],
    edges:[wire('a','b'),...edges]};
}

test('insert a cleaner on an existing wire, save and execute',async()=>{
  const clean=node('clean','cleanMarkdown');
  const g=graph([clean]);
  const edges=insertOnWire(g,g.edges[0],clean,'new');
  assert.equal(g.edges.length,1);
  const saved=validateProject({...g,edges});
  const result=await executeWorkflow(saved,process.cwd());
  assert.equal(result.steps.at(-1).output,'Hello');
});

test('insertion preserves the upstream branch port and fills the next free paragraph',()=>{
  const join=node('j','join',{inputCount:3});
  const g=graph([join,node('t','text')],[wire('t','j','first')]);
  g.nodes[0]=node('a','branch',{responses:['yes','no']});
  g.edges[0].output=1;
  const {edges}=validateProject({...g,edges:insertOnWire(g,g.edges[0],join,'next')});
  assert.equal(edges.find(e=>e.source==='a').output,1);
  assert.equal(edges.find(e=>e.target==='j' && e.source==='a').input,'second');
  assert.deepEqual(edges.at(-1),{id:'next',source:'j',target:'b',input:'value'});
});

test('skip occupied, ambiguous, cyclic, incompatible and control insertions',()=>{
  const clean=node('c','cleanMarkdown');
  const g=graph([clean,node('other','text')],[wire('other','c')]);
  assert.equal(insertOnWire(g,g.edges[0],clean,'id'),undefined);
  g.edges.pop();
  g.nodes[1]=node('b','join');
  g.edges[0].input='first';
  g.edges.push(wire('c','a','input_01'));
  g.nodes[0].config.text='$input_01';
  assert.equal(insertOnWire(g,g.edges[0],clean,'id'),undefined);
  g.edges.pop();
  for (const type of ['branch','foreach','preview','microphone']) {
    const n=node('x',type,types[type].defaults);
    assert.equal(insertOnWire({...g,nodes:[...g.nodes,n]},g.edges[0],n,'id'),undefined);
  }
  for(const port of ['condition','start','onlyIf','writeFolder','audio'])
    assert.equal(insertOnWire(g,wire('a','b',port),clean,'id'),undefined);
});

test('replace an occupied input without touching other inputs or losing wires on failure',()=>{
  const g=graph([node('c','cleanMarkdown'),node('d','text')],[wire('a','c')]);
  const old=structuredClone(g.edges);
  const next=wire('d','b');
  assert.deepEqual(planConnection(g,next).edges,[old[1],next]);
  assert.deepEqual(planConnection(g,wire('a','b'),g.edges[1]).edges,[old[0]]);
  g.nodes[1]=node('b','cleanMarkdown');
  g.edges.push(wire('b','d','input_01'));
  g.nodes.at(-1).config.text='$input_01';
  assert.match(planConnection(g,next,g.edges[1]).error,/loop/);
  assert.deepEqual(g.edges.slice(0,2),old);
});

test('replace group start connections using the same single-input rule',()=>{
  const g=graph([node('c','text')]);
  g.groups=g.nodes.map(n=>({id:'group-'+n.id,name:n.id,nodeIds:[n.id]}));
  g.edges.push(wire('group-a','group-b','start'));
  const next=wire('group-c','group-b','start');
  assert.deepEqual(validateProject({...g,edges:planConnection(g,next).edges}).edges,[g.edges[0],next]);
});
