import assert from 'node:assert/strict';
import test from 'node:test';
import { inputs, joinText } from '../src/workflow.js';
import { executeWorkflow, validateProject } from '../runners.mjs';

test('Join text preserves the text and separates paragraphs by one blank line', () => {
  assert.deepEqual(inputs({ type: 'join' }), ['first', 'second']);
  assert.equal(joinText({ first: 'A\nB\r\n', second: '\n  C $input' }), 'A\nB\n\n  C $input');
  assert.equal(joinText({ first: '', second: 'B' }), 'B');
  assert.equal(joinText({ first: 'A', second: '' }), 'A');
  assert.throws(() => joinText({ first: 'A' }), /Second/);
  assert.throws(() => joinText({ second: 'B' }), /First/);
});

test('Join text follows port order and passes its output to preview in full and scoped runs', async () => {
  const project = validateProject({
    name: 'Paragraphs', description: '',
    nodes: [
      { id: 'b', type: 'text', config: { text: 'Second paragraph.' } },
      { id: 'a', type: 'text', config: { text: 'First paragraph.' } },
      { id: 'join', type: 'join', config: {} },
      { id: 'preview', type: 'preview', config: {} },
    ].map(node => ({ ...node, name: node.id, x: 0, y: 0 })),
    edges: [
      { id: 'two', source: 'b', target: 'join', input: 'second' },
      { id: 'one', source: 'a', target: 'join', input: 'first' },
      { id: 'result', source: 'join', target: 'preview', input: 'value' },
    ],
    groups: [{ id: 'box', name: 'Check output', nodeIds: ['preview'] }],
  });
  for (const scope of [null, 'box']) {
    const result = await executeWorkflow(project, '.', scope);
    assert.equal(result.steps.at(-1).output, 'First paragraph.\n\nSecond paragraph.');
  }
});

test('File outputs a plain absolute path to Preview and Combine text, including in scoped runs', async () => {
  const { realpath, readFile } = await import('node:fs/promises');
  const file = 'package.json';
  const path = await realpath(file);
  const graph = validateProject({
    name: 'Paths', description: '',
    nodes: [
      { id: 'file', type: 'file', config: { path: file } },
      { id: 'preview', type: 'preview', config: {} },
      { id: 'template', type: 'text', config: { text: 'Open $input' } },
      { id: 'combine', type: 'combine', config: {} }
    ].map(n => ({ ...n, name: n.id, x: 0, y: 0 })),
    edges: [
      {id:'p',source:'file',target:'preview',input:'value'},
      {id:'t',source:'template',target:'combine',input:'template'},
      {id:'r',source:'file',target:'combine',input:'replacement'}
    ],
    groups: [{id:'g',name:'Paths',nodeIds:['preview','combine']}]
  });
  for (const scope of [null, 'g']) {
    const { steps } = await executeWorkflow(graph, '.', scope);
    if (!scope) assert.equal(steps[0].output, path);
    assert.equal(steps.find(s => s.nodeId === 'preview').output, path);
    assert.equal(steps.find(s => s.nodeId === 'combine').output, 'Open ' + path);
  }
  graph.nodes[0].config.mode = 'text';
  assert.equal((await executeWorkflow(graph, '.')).steps[0].output, await readFile(file,'utf8'));
});

test('Join text retains extra ports and follows input order after saving',async()=>{
  const count=4;
  const join={type:'join',id:'join',config:{inputCount:count}};
  const ports=inputs(join);
  assert.deepEqual(ports,['first','second','paragraph_3','paragraph_4']);
  const graph={name:'Extra paragraphs',description:'',
    nodes:[join,...ports.map(id=>({type:'text',id,config:{text:id}}))].map(n=>({...n,x:0,y:0,name:''})),
    edges:ports.map(id=>({id,source:id,target:'join',input:id})).reverse()};
  const saved=validateProject(JSON.parse(JSON.stringify(validateProject(graph))));
  const result=await executeWorkflow(saved,process.cwd());
  assert.equal(result.steps.at(-1).output,ports.join('\n\n'));
  join.config.inputCount=3;
  assert.throws(()=>validateProject(graph),/Invalid connection/);
  for(const n of [1,100,2.5,'4']) {
    join.config.inputCount=n;
    assert.throws(()=>validateProject(graph),/Join text/);
  }
});
