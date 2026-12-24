import test from 'node:test';
import assert from 'node:assert/strict';
import {microphoneWorkflow} from '../src/workflow.js';

test('mic runs include connected steps and prerequisites without unrelated consumers',()=>{
  const nodes=['mic','whisper','note','join','other','preview','next','gate'].map(id=>({id}));
  const groups=[{id:'one',nodeIds:['whisper','join']},{id:'two',nodeIds:['next']}];
  const edges=[['mic','whisper'],['whisper','join'],['note','join'],['note','other'],['join','preview'],['one','two'],['gate','two']]
    .map(([source,target])=>({source,target}));
  const result=microphoneWorkflow({nodes,groups,edges},'mic');
  assert.deepEqual(result.nodes.map(n=>n.id),['mic','whisper','note','join','preview','next','gate']);
  assert.equal(result.edges.length,6);
  assert.equal(nodes.length,8);
});
