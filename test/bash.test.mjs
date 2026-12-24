import test from 'node:test';
import assert from 'node:assert/strict';
import {validateProject,executeWorkflow} from '../runners.mjs';

function run(script,text='',timeoutSeconds='0',signal) {
  const nodes=['text','bash','preview'].map(type=>({
    type,id:type,name:type,x:0,y:0,config:{text,script,timeoutSeconds}
  }));
  const edges=[{id:'a',source:'text',target:'bash',input:'stdin'},
    {id:'b',source:'bash',target:'preview',input:'value'}];
  const project=validateProject({name:'Bash test',description:'',nodes,edges});
  return executeWorkflow(project,process.cwd(),null,{},signal);
}

test('Bash forwards literal stdin and preserves all stdout whitespace without stderr',async()=>{
  const text='  "$HOME" $(echo test) ;\nHola Ω\n\n';
  const result=await run('echo diagnostic >&2\ncat',text);
  assert.equal(result.steps.at(-1).output,text);
});

test('Bash pipes into the next node',async()=>{
  const result=await run("tr '[:lower:]' '[:upper:]'",'hello');
  assert.equal(result.steps.at(-1).output,'HELLO');
});

test('Bash exposes failed pipeline and skips downstream work',async()=>{
  const result=await run('(echo problem >&2; exit 7) | cat');
  assert.match(result.steps[1].message,/code 7.*problem/);
  assert.equal(result.steps[2].status,'skipped');
});

test('Bash enforces timeouts and cancels pipes',{timeout:4500},async()=>{
  const result=await run('sleep 15 | cat','','1');
  assert.match(result.steps[1].message,/timed out/);
  await assert.rejects(run('sleep 15 | cat','','0',AbortSignal.timeout(100)),{name:'TimeoutError'});
});
