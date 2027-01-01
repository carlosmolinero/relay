import test from 'node:test';
import assert from 'node:assert/strict';
import {editRoutes,inputs,selectRoute} from '../src/workflow.js';
import {executeWorkflow,validateProject} from '../runners.mjs';

const node=(id,type,config={})=>({id,type,config,name:id,x:0,y:0});
const edge=(source,target,input,output)=>({source,target,input,output,id:target+'-'+input});
const run=graph=>executeWorkflow(validateProject(graph),process.cwd());
function graph(a,b,value){
  const nodes=[node('a','text',{text:a}),node('b','text',{text:b}),
    node('r','ifElse',{routes:['First','Second','Fallback']})];
  const edges=[edge('a','r','if_0'),edge('b','r','if_1')];
  if(value!==undefined){
    nodes.push(node('data','text',{text:value}));
    edges.push(edge('data','r','value'));
  }
  for(const i of [0,1,2]){
    nodes.push(node('p'+i,'preview'));
    edges.push(edge('r','p'+i,'value',i));
  }
  return {name:'Route',description:'',nodes,edges,groups:[]};
}

test('first match passes only the selected value and Else can emit true',async()=>{
  for(const [a,b,value,route] of [['yes','true','hello',0],['0','1','',1],['false','no',undefined,2]]){
    const {steps,status}=await run(graph(a,b,value));
    assert.equal(status,'success');
    assert.equal(steps.find(s=>s.nodeId==='r').route,route);
    assert.deepEqual(steps.filter(s=>s.nodeId.startsWith('p')&&s.status==='success').map(s=>[s.nodeId,s.output]),[['p'+route,value??true]]);
  }
  const router=graph('','').nodes[2];
  assert.equal(selectRoute(router,{if_0:true}),0);
  assert.throws(()=>selectRoute(router,{if_0:false}),/Connect input/);
  assert.throws(()=>selectRoute(router,{if_0:null}),/needs/);
});

test('route edits preserve inputs, payload, Else wires and group controls',()=>{
  const g=validateProject(graph('false','true','payload'));
  const r=g.nodes[2];
  g.groups.push({id:'group',name:'Box',nodeIds:['p1']});
  g.edges.push(edge('r','group','condition',1));
  editRoutes(g,r,'up',1);
  assert.equal(g.edges.find(e=>e.source==='b').input,'if_0');
  assert.equal(g.edges.at(-1).output,0);
  editRoutes(g,r,'add');
  assert.equal(g.edges.find(e=>e.target==='p2').output,3);
  assert.deepEqual(inputs(r),['if_0','if_1','if_2','value']);
  editRoutes(g,r,'remove',1);
  assert.equal(g.edges.find(e=>e.target==='p2').output,2);
  assert.equal(g.edges.find(e=>e.source==='data').input,'value');
  assert.ok(!g.edges.some(e=>e.source==='a'||e.target==='p0'));
  assert.deepEqual(validateProject(g).nodes[2].config.routes,['Second','','Fallback']);
});

test('Only if and NOT follow activation even with a false-looking payload',async()=>{
  const g=graph('no','yes','false');
  g.groups.push({id:'group',name:'Box',nodeIds:['p1']});
  g.nodes.push(node('invert','not'));
  g.edges.push(edge('r','group','condition',1),edge('r','invert','a',1));
  const result=await run(g);
  assert.equal(result.steps.find(s=>s.nodeId==='p1').output,'false');
  assert.equal(result.steps.find(s=>s.nodeId==='invert').output,false);
});

test('route preserves JSON in For Each and filters Collect',async()=>{
  const nodes=[node('data','text',{text:'[{"score":4},{"score":5},{"score":6}]'}),
    node('loop','foreach',{fields:['score']}),node('check','compare'),node('r','ifElse'),node('out','collect')];
  const edges=[edge('data','loop','value'),edge('loop','check','a',2),edge('check','r','if_0'),
    edge('loop','r','value',0),edge('r','out','value',0)];
  const result=await run({name:'Loop',description:'',nodes,edges});
  assert.deepEqual(result.steps.at(-1).output?.value,[{score:5},{score:6}],JSON.stringify(result.steps));
});

test('file paths and chat messages reach just one destination',async()=>{
  for(const [type,config] of [['file',{mode:'path',path:'README.md'}],['chat',{}]]){
    const g=graph('no','no','old');
    g.nodes[3]=node('data',type,config);
    const {steps}=await executeWorkflow(validateProject(g),process.cwd(),null,{},undefined,undefined,{message:'route this'});
    const outputs=steps.filter(s=>s.nodeId.startsWith('p')&&s.status==='success');
    assert.equal(outputs.length,1);
    assert.equal(outputs[0].nodeId,'p2');
    assert.equal(outputs[0].output,steps.find(s=>s.nodeId==='data').output);
    if(type==='chat') assert.equal(outputs[0].output,'route this');
    else assert.match(outputs[0].output,/README\.md$/);
  }
});

test('an inactive Value wire skips the router instead of emitting true',async()=>{
  const g=graph('yes','yes','yes');
  g.nodes.push(node('choice','branch',{responses:['yes','no']}));
  g.edges=g.edges.filter(e=>e.source!=='data');
  g.edges.push(edge('data','choice','value'),edge('choice','r','value',1));
  const result=await run(g);
  assert.equal(result.steps.find(s=>s.nodeId==='r').inactive,true);
  assert.ok(result.steps.filter(s=>s.nodeId.startsWith('p')).every(s=>s.inactive));
});
