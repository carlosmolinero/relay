import test from 'node:test';
import assert from 'node:assert/strict';
import {runAntigravity} from '../antigravity.mjs';
import {registerAgents,inputs} from '../src/workflow.js';

const agent={driver:'antigravity',id:'antigravity',name:'Antigravity',command:'agy',timeout:5000};
const cfg={model:'demo',effort:'low'};
const opts={prompt:'Question',cwd:process.cwd(),writable:false};
test('Antigravity supports the four agent inputs',()=>{
  registerAgents([agent]);
  assert.deepEqual(inputs({type:agent.id}),['prompt','context','system','writeFolder']);
});
test('native ID, output stream, standing instructions and restrictions',async()=>{
  let saved;
  const events=[];
  const input={system:'Use metres',session:{id:'id-1',save:id=>{saved=id;}},notify:e=>events.push(e)};
  const run=async(cmd,args,{onLine,stdin})=>{
    assert.equal(cmd,'agy');
    const arg=key=>args[args.indexOf(key)+1];
    assert.equal(arg('--model'),'demo');
    assert.equal(arg('--effort'),'low');
    assert.equal(arg('--conversation'),'id-1');
    assert(!args.includes('--dangerously-skip-permissions'));
    const deny=JSON.parse(arg('--settings')).permissions.deny;
    for(const action of ['write_file','command','read_url','execute_url','mcp'])assert(deny.includes(action+'(*)'));
    assert.match(JSON.parse(stdin).message.content,/Use metres[\s\S]+Question/);
    onLine(JSON.stringify({event:'step_update',step_update:{step_type:'agent_response',step_index:1,text_delta:'OK'}}));
    onLine(JSON.stringify({event:'result',result:{status:'SUCCESS',response:'OK',conversation_id:'id-1'}}));
  };
  assert.equal(await runAntigravity(run,agent,cfg,input,opts),'OK');
  assert.equal(saved,'id-1');
  assert.equal(events.filter(e=>e.delta).length,1);
});
test('structured response and no implicit continuation',async()=>{
  const schema={type:'object',properties:{answer:{type:'string',enum:['YES','NO']}}};
  const run=async(cmd,args,{onLine})=>{
    assert(!args.includes('--continue')&&!args.includes('--conversation'));
    assert.deepEqual(JSON.parse(args[args.indexOf('--json-schema')+1]),schema);
    onLine(JSON.stringify({event:'result',result:{status:'SUCCESS',response:'{"answer":"YES"}'}}));
  };
  assert.equal(await runAntigravity(run,agent,cfg,{}, {...opts,schema}),'YES');
});
test('a different session ID fails closed',async()=>{
  const run=async(cmd,args,{onLine})=>onLine(JSON.stringify({event:'result',result:{status:'SUCCESS',conversation_id:'other',response:'OK'}}));
  await assert.rejects(runAntigravity(run,agent,cfg,{session:{id:'expected'}},opts),/different conversation/);
});
