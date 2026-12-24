import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateGate} from '../src/workflow.js';
import {executeWorkflow,validateProject} from '../runners.mjs';

test('logic truth tables and required inputs',()=>{
  for (const a of [false,true]) for (const b of [false,true]) {
    const input={a:a?'YES':'no', b:{kind:'json',value:b}};
    for (const [type,result] of Object.entries({and:a&&b,or:a||b,xor:a!==b,nor:!(a||b),not:!a})) {
      assert.equal(evaluateGate({type},input),result);
    }
  }
  assert.throws(()=>evaluateGate({type:'or'},{a:true}),/Connect input B/);
  assert.throws(()=>evaluateGate({type:'not'},{a:'maybe'}),/Input A/);
});

test('branch signals feed gates, including an active branch labeled NO', async()=>{
  const nodes=[['text',{text:'["YES","NO","OTHER"]'}],['foreach',{}],['branch',{responses:['YES','NO','OTHER']}],
    ['or',{}],['not',{}],['collect',{}],['preview',{}]].map(([type,config],i)=>({id:'n'+i,name:type,type,config,x:0,y:0}));
  const edges=[[0,1,'value'],[1,2,'value',0],[2,3,'a',0],[2,3,'b',1],[3,4,'a'],[1,5,'value',0],[4,5,'onlyIf'],[5,6,'value']]
    .map(([a,b,input,output],i)=>({id:'w'+i,source:'n'+a,target:'n'+b,input,output}));
  const run=()=>executeWorkflow(validateProject({name:'Gates',description:'',nodes,edges}),process.cwd());
  assert.deepEqual((await run()).steps.at(-1).output.value,['OTHER']);
  nodes[3].type='xor';
  assert.deepEqual((await run()).steps.at(-1).output.value,['OTHER']);
  nodes[3].type='nor';
  assert.deepEqual((await run()).steps.at(-1).output.value,['YES','NO']);
  nodes[0].config.text='["unknown"]';
  assert.equal((await run()).status,'error');
});
