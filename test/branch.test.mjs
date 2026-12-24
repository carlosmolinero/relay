import test from 'node:test';
import assert from 'node:assert/strict';
import { executeWorkflow, validateProject } from '../runners.mjs';

function choices(text) {
  const nodes = [
    ['text', {text}], ['branch', {responses:['First option', 'Second', 'Third']}],
    ['preview', {}], ['text', {text:'Selected $input_01'}], ['preview', {}],
    ['save', {path:'',filename:'must never run'}],
  ].map(([type,config],i) => ({id:'n'+i,name:type,type,config,x:0,y:0}));
  const edges = [[0,1,'value'],[1,2,'value',0],[1,3,'input_01',1],[3,4,'value'],[1,5,'value',2]]
    .map(([a,b,input,output],i) => ({id:'w'+i,source:'n'+a,target:'n'+b,input,output}));
  return {name:'Test',description:'',nodes,edges};
}
test('saved branch ports route only the selected path and skip inactive descendants', async () => {
  for (const answer of ['First option', 'Second']) {
    const graph = validateProject(JSON.parse(JSON.stringify(validateProject(choices(answer)))));
    const run = await executeWorkflow(graph, process.cwd());
    assert.equal(run.status,'success');
    assert.equal(run.steps[5].inactive,true);
    if (answer === 'Second') {
      assert.equal(run.steps[4].output,'Selected Second');
      assert.deepEqual(run.traversed,['w0','w2','w3']);
    } else {
      assert.equal(run.steps[2].output,answer);
      assert.equal(run.steps[4].inactive,true);
      assert.deepEqual(run.traversed,['w0','w1']);
    }
  }
});
test('unmatched labels, duplicate choices and nonexistent outputs fail closed', async () => {
  const graph = choices('second');
  assert.equal((await executeWorkflow(validateProject(graph),process.cwd())).status,'error');
  graph.nodes[1].config.responses[0] = 'Second';
  assert.match((await executeWorkflow(validateProject(graph),process.cwd())).steps[1].message,/unique/);
  graph.edges[1].output = 3;
  assert.throws(() => validateProject(graph),/branch output/);
});
