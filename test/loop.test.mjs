import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { executeWorkflow, validateProject } from '../runners.mjs';

function graph(items, options = {}) {
  const nodes = [
    ['source','text',{text:JSON.stringify({data:{files:items}})}],
    ['loop','foreach',{arrayPath:'data.files',fields:['name'],...options}],
    ['file','file',{mode:'text'}], ['folder','folder',{path:'files'}],
    ['results','collect',{}], ['save','save',{}],
  ].map(([id,type,config])=>({id,name:id,type,config,x:0,y:0}));
  const edges = [
    ['source','loop','value'],['loop','file','path',2],['folder','file','folder'],
    ['file','results','value'],['results','save','value'],
  ].map(([source,target,input,output],i)=>({id:'e'+i,source,target,input,output}));
  return {name:'Loop',description:'',nodes,edges};
}
async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(),'relay-foreach-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await mkdir(join(root,'files'));
  await writeFile(join(root,'files','one'),'first');
  await writeFile(join(root,'files','two'),'second');
  await writeFile(join(root,'outside'),'blocked');
  return root;
}

test('loop reads dynamic filenames and saves one ordered array after parallel execution',async t=>{
  const root = await fixture(t);
  const p = graph([{name:'two'},{name:'one'},{name:'two'}],{execution:'parallel'});
  const run = await executeWorkflow(validateProject(p),root);
  assert.equal(run.status,'success');
  assert.deepEqual(JSON.parse(await readFile(join(root,'result.json'),'utf8')),['second','first','second']);
  assert.equal((await readdir(root)).length,3);
});
test('empty arrays never run body and collect into []',async t=>{
  const root = await fixture(t);
  const run = await executeWorkflow(validateProject(graph([])),root);
  assert.equal(run.steps.find(s=>s.nodeId==='file').status,'skipped');
  assert.deepEqual(run.steps.find(s=>s.nodeId==='results').output.value,[]);
});
test('folder containment and missing field failures stop or continue explicitly',async t=>{
  const root = await fixture(t);
  const p = graph([{name:'../outside'},{bad:'no name'},{name:'one'}]);
  const stopped = await executeWorkflow(validateProject(p),root);
  assert.equal(stopped.status,'error');
  assert.equal(stopped.steps.at(-1).status,'skipped');
  p.nodes[1].config.onError='continue';
  const run = await executeWorkflow(validateProject(p),root);
  assert.match(run.steps.find(s=>s.nodeId==='loop').message,/2 failed/);
  assert.deepEqual(run.steps.find(s=>s.nodeId==='results').output.value,['first']);
});
test('branch in loop filters items and separate collectors preserve indices and objects',async t=>{
  const root = await fixture(t);
  const p = graph([{name:'one'},{name:'two'},{name:'one'}]);
  Object.assign(p.nodes[2],{type:'branch',config:{responses:['one','two']}});
  p.edges.splice(2,1);
  p.edges[1].input='value';
  p.edges[2].output=0;
  for (const output of [0,1]) {
    const id = 'collect'+output;
    p.nodes.push({id,name:id,x:0,y:0,type:'collect',config:{}});
    p.edges.push({id,source:'loop',target:id,input:'value',output});
  }
  const run = await executeWorkflow(validateProject(p),root);
  const values = id => run.steps.find(s=>s.nodeId===id).output.value;
  assert.deepEqual(values('results'),['one','one']);
  assert.deepEqual(values('collect0'),[{name:'one'},{name:'two'},{name:'one'}]);
  assert.deepEqual(values('collect1'),['0','1','2']);
});

test('Collect Only if filters values without replacing them with branch labels', async t => {
  const root = await fixture(t);
  const p = graph([{name:'one',type:'image'},{name:'two',type:'vector'}]);
  p.nodes[1].config.fields.push('type');
  p.nodes.push({id:'gate',type:'branch',name:'Gate',x:0,y:0,config:{responses:['vector','image','other']}});
  p.edges.push({id:'type',source:'loop',output:3,target:'gate',input:'value'},
    {id:'condition',source:'gate',output:1,target:'results',input:'onlyIf'});
  for (const [output,expected] of [[1,['first']],[0,['second']],[2,[]]]) {
    p.edges.at(-1).output = output;
    const run = await executeWorkflow(validateProject(p),root);
    assert.equal(run.status,'success');
    assert.deepEqual(run.steps.find(s=>s.nodeId==='results').output.value,expected);
  }
  p.edges.at(-1).source='file';
  assert.throws(()=>validateProject(p),/Invalid connection/);
});
