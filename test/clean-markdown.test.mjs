import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanMarkdown} from '../src/chat-format.js';
import {sentenceQueue} from '../speech.mjs';
import {validateProject,executeWorkflow} from '../runners.mjs';

test('plain text keeps words, labels, code, comparisons and table cells',()=>{
  assert.equal(cleanMarkdown('# **Heading**\n\n> *Hello* <b>there</b>!\n\n- [Site](https://example.org)\n- ![A cat](cat.png)'),
    'Heading\nHello there!\nSite\nA cat');
  assert.equal(cleanMarkdown('3 < 5 &amp; 5 > 2. Use `x_y`.\n\n```js\nfoo()\n```'),'3 < 5 & 5 > 2. Use x_y.\nfoo()');
  assert.equal(cleanMarkdown('| A | B |\n|---|---|\n| x | y |'),'A, B\nx, y');
});

test('cleaning a speech branch preserves the original reply',async()=>{
  const graph=validateProject({name:'Speech',description:'',groups:[],
    nodes:['chat','reply','cleanMarkdown'].map(type=>({type,id:type,x:0,y:0,name:'',config:{}})),
    edges:['reply','cleanMarkdown'].map(target=>({id:target,source:'chat',target,input:'value'}))});
  const message='## Hello **there**';
  const result=await executeWorkflow(graph,process.cwd(),null,{},undefined,undefined,{message});
  assert.equal(result.steps.find(s=>s.nodeId==='reply').output,message);
  assert.equal(result.steps.find(s=>s.nodeId==='cleanMarkdown').output,'Hello there');
});

test('streamed fragments are cleaned before synthesis without repeating the final message',async()=>{
  const heard=[];
  const queue=sentenceQueue(async text=>{
    heard.push(text);
    const wav=Buffer.alloc(48);
    wav.write('data',36);
    return wav;
  },()=>{},cleanMarkdown);
  queue.add('**Hel');
  queue.add('lo**. Next [lin');
  await queue.idle();
  assert.deepEqual(heard,['Hello.']);
  queue.add('k](https://example.org)!');
  await queue.finish('Hello. Next link!');
  assert.deepEqual(heard,['Hello.','Next link!']);
});
