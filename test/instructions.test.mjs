import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {validateProject,executeWorkflow} from '../runners.mjs';
import {definitions} from '../agents.mjs';
import {types,inputs} from '../src/workflow.js';

const node=(id,type,config={})=>({id,type,name:'',config,x:0,y:0});
const graph=(nodes,wires)=>validateProject({name:'Test',description:'',nodes,edges:
  wires.map(([source,target,input],i)=>({source,target,input,id:'edge'+i}))});

test('legacy instructions migrate to text with literal placeholders and existing wires',async()=>{
  const text='Explain $input_01 briefly.';
  const project=graph([node('old','instructions',{text}),node('ask','text',{text:'Hello'}),node('history','memory')],
    [['old','history','system'],['ask','history','message']]);
  assert.equal(types.instructions,undefined);
  assert.equal(types.memory.name,'Conversation History');
  assert.equal(project.nodes[0].type,'text');
  const run=await executeWorkflow(project,process.cwd());
  assert.equal(run.steps[0].output,text);
  assert.equal(run.status,'success');
});

test('compatible agents accept system instructions, audio and image models do not',()=>{
  for(const type of ['strata','codex']) assert.ok(inputs({type}).includes('system'));
  for(const type of ['phonon','whisper','ideogram']) assert.ok(!inputs({type}).includes('system'));
});

test('composed instructions reach Strata as one system role ahead of history',async t=>{
  let received;
  const server=createServer(async(req,res)=>{
    if(req.url==='/health') return res.end('{}');
    let body='';
    for await(const part of req) body+=part;
    received=JSON.parse(body).messages;
    res.end(JSON.stringify({choices:[{message:{content:'ok'}}]}));
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const launcher=definitions.get('strata').launchers['strata4-local'];
  const old=launcher.url;
  t.after(()=>{launcher.url=old;server.close();});
  launcher.url='http://127.0.0.1:'+server.address().port;
  const project=graph([node('a','text',{text:'Be brief.'}),node('b','text',{text:'Use English.'}),
    node('join','join'),node('question','chat'),node('history','memory'),node('agent','strata')],
    [['a','join','first'],['b','join','second'],['join','agent','system'],['question','history','message'],
     ['a','history','system'],['history','agent','prompt']]);
  const history=[{role:'user',content:'Hi'},{role:'assistant',content:'Hello'}];
  const run=await executeWorkflow(project,process.cwd(),null,{},undefined,undefined,{history,message:'What?'});
  assert.equal(run.status,'success',JSON.stringify(run.steps));
  assert.deepEqual(received,[{role:'system',content:'Be brief.\n\nUse English.'},...history,{role:'user',content:'What?'}]);
});
