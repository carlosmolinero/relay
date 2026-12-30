import test from 'node:test';
import assert from 'node:assert/strict';
import {validateProject,executeWorkflow} from '../runners.mjs';
import {definitions} from '../agents.mjs';
import {types,inputs} from '../src/workflow.js';
import {join} from 'node:path';
import {paths} from '../paths.mjs';

const id='cohere-nano';
function graph(path,config={},source='file') {
  return validateProject({name:'Nano test',description:'',groups:[],
    nodes:[source,id,'preview'].map(type=>({type,id:type,x:0,y:0,name:'',
      config:type===source?{path,mode:'path'}:type===id?config:{}})),
    edges:[{id:'audio',source,target:id,input:'audio'},{id:'out',source:id,target:'preview',input:'value'}]});
}

test('Cohere accepts microphone and file audio and resolves model files outside the checkout',()=>{
  const node=graph('clip.webm',{},'microphone').nodes[1];
  assert.deepEqual(inputs(node),['audio']);
  assert.equal(types[id].transcribeOnly,true);
  assert.equal(node.config.language,'');
  assert.equal(types.whisper.transcribeOnly,false);
  const agent=definitions.get(id);
  if (types[id].source==='agents/cohere-nano.json')
    assert.equal(agent.files.decoder,join(paths.runtimes,id,'cohere-transcribe-2.0-nano-Q4_K_M.gguf'));
});

test('local Nano microphone recording to preview',{skip:!process.env.RELAY_NANO_SAMPLE || !process.env.RELAY_NANO_SPANISH},async()=>{
  const result=await executeWorkflow(graph(process.env.RELAY_NANO_SAMPLE,{},'microphone'),process.cwd());
  assert.equal(result.status,'success',JSON.stringify(result.steps));
  assert.match(result.steps[1].output,/open the window/i);
  assert.equal(result.steps.at(-1).output,result.steps[1].output);
  const es=await executeWorkflow(graph(process.env.RELAY_NANO_SPANISH,{language:'es'}),process.cwd());
  assert.equal(es.status,'success',JSON.stringify(es.steps));
  assert.match(es.steps[1].output,/abre la ventana/i);
});
