import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {sessionFor} from '../sessions.mjs';
import {sentenceQueue} from '../speech.mjs';
import {chatCompletion,validateProject} from '../runners.mjs';

test('reuse is opt-in and saved separately for each model',()=>{
  const graph=validateProject({name:'chat',description:'',nodes:['strata','codex'].map(type=>({
    type,id:type,name:type,x:0,y:0,config:type==='strata'?{mode:'pi',reuseSession:true}:{}
  })),edges:[]});
  assert.deepEqual(validateProject(graph).nodes.map(n=>n.config.reuseSession),[true,false]);
});

test('native sessions are isolated by conversation and node',async t=>{
  const root=await mkdtemp(join(tmpdir(),'relay-native-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const chat=crypto.randomUUID(),id=crypto.randomUUID();
  await (await sessionFor(root,chat,['node'])).save(id);
  assert.equal((await sessionFor(root,chat,['node'])).id,id);
  assert.equal((await sessionFor(root,chat,['other'])).id,undefined);
  assert.equal((await sessionFor(root,crypto.randomUUID(),['node'])).id,undefined);
});

test('SSE handles split frames, private reasoning and cache counters',async t=>{
  const server=createServer((req,res)=>{
    res.writeHead(200,{'content-type':'text/event-stream'});
    res.write('data: {"choices":[{"delta":{"reasoning_content":"private"}}]}\r\n\r\ndata: {"cho');
    res.end('ices":[{"delta":{"content":"hi"}}]}\n\ndata: {"timings":{"cache_n":5}}\n\ndata: [DONE]\n\n');
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const seen=[];
  const answer=await chatCompletion('http://127.0.0.1:'+server.address().port,{},undefined,e=>seen.push(e));
  assert.equal(answer,'hi');
  assert.deepEqual(seen,[{thinking:true},{delta:'hi'},{timings:{cache_n:5}}]);
});

test('speech begins before final output and assembles one WAV in order',async()=>{
  const heard=[];
  const q=sentenceQueue(async text=>{
    heard.push(text);
    const bytes=Buffer.alloc(48);
    bytes.write('data',36);
    return bytes;
  },()=>{});
  q.add('Value 3.');
  q.add('14. Next');
  await q.idle();
  assert.deepEqual(heard,['Value 3.14.']);
  q.add(' sentence!');
  const wav=await q.finish('Value 3.14. Next sentence!');
  assert.deepEqual(heard,['Value 3.14.','Next sentence!']);
  assert.equal(wav.readUInt32LE(40),8);
});

test('Pi chat uses scoped memory and emits only answer text',async()=>{
  const {piChat}=await import('../sessions.mjs');
  const id=crypto.randomUUID(),session={id,dir:'/tmp/relay-test',save:async next=>assert.equal(next,id)};
  const events=[];
  const run=async(cmd,args,options)=>{
    assert.ok(args.includes(id));
    assert.equal(options.env.MEMORY_DB,join(session.dir,id+'.db'));
    for (const event of [{type:'session',id},
      {type:'message_update',assistantMessageEvent:{type:'thinking_delta',delta:'hidden'}},
      {type:'tool_execution_start',toolCallId:'one',toolName:'read',args:{path:'private'}},
      {type:'tool_execution_end',toolCallId:'one',toolName:'read',durationMs:23,result:'private'},
      {type:'message_update',assistantMessageEvent:{type:'text_delta',delta:'Hello'}},
      {type:'message_end',message:{role:'assistant',content:[{type:'text',text:'Hello'}]}}]) options.onLine(JSON.stringify(event));
  };
  assert.equal(await piChat(run,'pi',[],{},session,event=>events.push(event)),'Hello');
  assert.deepEqual(events,[{phase:'Resuming Pi session'},{thinking:true},
    {tool:{id:'one',name:'read',done:false,failed:false,duration:undefined}},
    {tool:{id:'one',name:'read',done:true,failed:false,duration:23}},{delta:'Hello'}]);
});

test('Codex reports tool labels and failures without arguments or results',async()=>{
  const {codexActivity}=await import('../sessions.mjs');
  assert.deepEqual(codexActivity({type:'reasoning',text:'private'},false),{thinking:true});
  assert.deepEqual(codexActivity({type:'mcpToolCall',id:'a',server:'blender',tool:'render',
    arguments:'private',result:'private',durationMs:2300,status:'failed'},true),
    {tool:{id:'a',name:'blender · render',duration:2300,done:true,failed:true}});
  assert.equal(codexActivity({type:'agentMessage'},false),null);
});

test('shared Pi memory follows the normal Pi environment independently of session reuse',async()=>{
  const {piChat}=await import('../sessions.mjs');
  for(const env of [{},{MEMORY_DB:'/tmp/custom-pi-memory.db'}]) {
    for(const ephemeral of [true,false]){
      const id=crypto.randomUUID();
      const session={id,ephemeral,dir:'/tmp/relay-test',save:async next=>assert.equal(next,id)};
      const run=async(cmd,args,options)=>{
        assert.deepEqual(options.env,env);
        options.onLine(JSON.stringify({type:'session',id}));
        options.onLine(JSON.stringify({type:'message_end',message:{role:'assistant',content:[{type:'text',text:'yes'}]}}));
      };
      assert.equal(await piChat(run,'pi',[],{env},session,undefined,true),'yes');
    }
  }
});
