import test from 'node:test';
import assert from 'node:assert/strict';
import {validateProject, executeWorkflow} from '../runners.mjs';

function example() {
  const nodes = [['second','text',{text:'Independent'}],['output','preview',{}],
    ['first','text',{text:'NO'}],['check','branch',{responses:['YES','NO']}]]
    .map(([id,type,config])=>({id,name:id,x:0,y:0,type,config}));
  const groups = [{id:'before',name:'First',nodeIds:['first','check']},
    {id:'after',name:'Second',nodeIds:['second','output']}];
  const edges = [['first','check'],['second','output'],['before','after','start']]
    .map(([source,target,input='value'],i)=>({id:'e'+i,source,target,input}));
  return {name:'Sequence',description:'',nodes,groups,edges};
}
const run = (p,id) => executeWorkflow(validateProject(p),process.cwd(),id);
test('Done waits for every step and preserves independent inputs with no condition',async()=>{
  const result = await run(example());
  assert.deepEqual(result.steps.map(s=>s.nodeId),['first','check','second','output']);
  assert.equal(result.steps.at(-1).output,'Independent');
  assert.ok(result.traversed.includes('e2'));
});
test('a condition gates the entire box and the local RUN button remains independent',async()=>{
  const p=example();
  p.edges.push({id:'if',input:'condition',source:'check',target:'after',output:0});
  const result = await run(p);
  assert.deepEqual(result.steps.slice(-2).map(s=>s.status),['skipped','skipped']);
  assert.equal(result.status,'success');
  assert.equal((await run(p,'after')).steps.at(-1).output,'Independent');
  p.edges.at(-1).output=1;
  assert.equal((await run(p)).steps.at(-1).output,'Independent');
  p.nodes[3].type='not';
  p.edges[0].input='a';
  delete p.edges.at(-1).output;
  assert.equal((await run(p)).steps.at(-1).output,'Independent');
  p.nodes[2].config.text='YES';
  assert.equal((await run(p)).steps.at(-1).status,'skipped');
});
test('failures block continuation and mixed cycles are rejected',async()=>{
  const p=example();
  p.nodes[2].config.text='unknown';
  const result=await run(p);
  assert.equal(result.status,'error');
  assert.equal(result.steps.at(-1).status,'skipped');
  p.edges.push({id:'cycle',source:'after',target:'before',input:'start'});
  assert.throws(()=>validateProject(p),/Invalid connection/);
  p.edges.pop();
  p.nodes[2].config.text='$input_01';
  p.edges.push({id:'cycle',source:'second',target:'first',input:'input_01'});
  assert.throws(()=>validateProject(p),/Invalid connection/);
});
