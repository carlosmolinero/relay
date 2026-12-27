import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chatWorkflow,microphoneWorkflow,openingWorkflow,inputs,portLabel} from '../src/workflow.js';
import {chatHistory, executeWorkflow, validateProject} from '../runners.mjs';

const nodes = ['text','chat','ask','reply'].map(type=>({
  type,id:type,name:'',x:0,y:0,config:type==='text'?{text:'Transcript'}:{}
}));
const edges = ['external','question','value'].map((input,i)=>({
  id:input,input,source:nodes[i].id,target:nodes[i+1].id
}));
const graph = validateProject({name:'Chat test',description:'',nodes,edges,groups:[]});

for (const typed of [false,true]) test(typed ? 'typed turn bypasses transcription' : 'external text feeds Chat Input', async()=>{
  const workflow = typed ? chatWorkflow(graph,'chat') : graph;
  const seen = [];
  const result = await executeWorkflow(workflow, process.cwd(),null,{},undefined,undefined,{
    message:'Typed', received:msg=>seen.push(msg), ask:async question=>{
      seen.push(question);
      return 'Confirmed';
    }
  });
  assert.equal(result.status,'success');
  assert.equal(result.steps.at(-1).output,'Confirmed');
  assert.deepEqual(seen,Array(2).fill(typed?'Typed':'Transcript'));
  assert.equal(result.steps.some(step=>step.nodeId==='text'),!typed);
});

test('memory bounds history and keeps system instructions separate',()=>{
  const history=[{role:'assistant',content:'Old'},{role:'user',content:'Current'}];
  assert.deepEqual(chatHistory(history,'2','Brief'),[{role:'system',content:'Brief'},history[1]]);
  assert.deepEqual(chatHistory(history,'0'),[]);
  assert.throws(()=>chatHistory(history,'101'));
});

test('chat forwards multiple validated paths and supports older file requests',async()=>{
  const workflow=chatWorkflow(graph,'chat');
  const run=options=>executeWorkflow(workflow,process.cwd(),null,{},undefined,undefined,{
    message:'Read',ask:async q=>q,...options
  });
  const result=await run({attachments:[{kind:'file',path:'README.md'},{kind:'folder',path:'src'}]});
  assert.equal(result.steps.at(-1).output,'Read\n\nAttached file: '+join(process.cwd(),'README.md')+'\nAttached folder: '+join(process.cwd(),'src'));
  assert.equal((await run({attachment:'README.md'})).steps[0].output,'Read\n\nAttached file: '+join(process.cwd(),'README.md'));
  assert.equal((await run({attachments:[{kind:'folder',path:'README.md'}]})).status,'error');
});

test('opening wire, typed reply and external recording select independent sources',async()=>{
  const start={...nodes[0],id:'initial',config:{text:'Draw the plan'}};
  const full=validateProject({...graph,nodes:[...nodes,start],edges:[...edges,{id:'run',source:'initial',target:'chat',input:'runMessage'}]});
  assert(inputs(nodes[1]).includes('runMessage'));
  assert.equal(portLabel('runMessage'),'Message on Run');
  for(const [workflow,expected,unused] of [[full,'Draw the plan',['text']],[chatWorkflow(full,'chat'),'Edit',['initial','text']],[microphoneWorkflow(full,'text'),'Transcript',['initial']]]){
    const result=await executeWorkflow(workflow,process.cwd(),null,{},undefined,undefined,{message:'Edit',ask:async q=>q});
    assert.equal(result.steps.at(-1).output,expected);
    assert(!result.steps.some(s=>unused.includes(s.nodeId)));
  }
  assert.deepEqual(openingWorkflow(graph),graph);
});
