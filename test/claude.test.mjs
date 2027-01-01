import test from 'node:test';
import assert from 'node:assert/strict';
import {runClaude} from '../claude.mjs';
import {registerAgents,types,inputs,supportsChoices} from '../src/workflow.js';

const agent={driver:'claude',id:'claude',name:'Claude Code',command:'claude',timeout:5000,
  browserServers:['browser'],trustedMcpServers:{browser:{command:'/browser',args:[]},blender:{command:'/blender',args:[]}}};
const opts={prompt:'Question',cwd:process.cwd(),writable:false};
const run=(check,events)=>async(cmd,args,options)=>{
  assert.equal(cmd,'claude');
  assert.equal(options.stdin,'Question\n');
  assert.equal(options.timeout,5000);
  assert.ok(args.includes('--strict-mcp-config'));
  assert.ok(!args.includes('--dangerously-skip-permissions'));
  check(key=>args.includes(key)?args[args.indexOf(key)+1]:undefined,args);
  for(const event of events) options.onLine(JSON.stringify(event));
};
const success={type:'result',subtype:'success',result:'OK',session_id:'one'};
test('Claude exposes workspace inputs and starts restricted',async()=>{
  registerAgents([agent]);
  assert.deepEqual(inputs({type:'claude'}),['prompt','context','system','writeFolder']);
  assert.ok(supportsChoices('claude'));
  const config=types.claude.defaults;
  assert.equal(config.reuseSession,false);
  assert.equal(config.sandbox,'read-only');
  const cli=run((arg,args)=>{
    assert.equal(arg('--tools'),'Read,Glob,Grep');
    assert.equal(arg('--permission-mode'),'dontAsk');
    assert.equal(arg('--mcp-config'),undefined);
    assert.ok(args.includes('--no-session-persistence'));
  },[success]);
  assert.equal(await runClaude(cli,agent,config,{},opts),'OK');
});
test('Claude resumes an explicit session, streams once, separates browser trust',async()=>{
  const events=[];
  let saved;
  const cli=run(arg=>{
    assert.equal(arg('--resume'),'one');
    assert.equal(arg('--model'),'sonnet');
    assert.equal(arg('--effort'),'low');
    assert.equal(arg('--append-system-prompt'),'Use metres');
    assert.deepEqual(Object.keys(JSON.parse(arg('--mcp-config')).mcpServers),['blender']);
    assert.ok(arg('--tools').includes('WebSearch'));
    assert.ok(!arg('--tools').includes('Bash'));
  },[{type:'stream_event',event:{type:'message_start',message:{id:'m'}}},
     {type:'stream_event',event:{type:'content_block_delta',delta:{type:'text_delta',text:'OK'}}},success]);
  await runClaude(cli,agent,{model:'sonnet',effort:'low',commands:true,webSearch:'live',mcpAccess:true},
    {system:'Use metres',session:{id:'one',save:id=>{saved=id;}},notify:e=>events.push(e)},opts);
  assert.equal(saved,'one');
  assert.deepEqual(events.filter(e=>e.delta),[{delta:'OK',itemId:'m'}]);
});
test('Claude validates session identity, errors and structured answers',async()=>{
  const schema={type:'object',properties:{answer:{type:'string',enum:['YES','NO']}}};
  const cli=run(arg=>{
    assert.deepEqual(JSON.parse(arg('--json-schema')),schema);
    assert.ok(arg('--tools').includes('Write'));
  },[{...success,structured_output:{answer:'YES'}}]);
  assert.equal(await runClaude(cli,agent,{}, {},{...opts,writable:true,schema}),'YES');
  await assert.rejects(runClaude(run(()=>{},[success]),agent,{}, {session:{id:'two'}},opts),/different session/);
  await assert.rejects(runClaude(run(()=>{},[{...success,is_error:true,result:'Login required'}]),agent,{}, {},opts),/Login required/);
});
