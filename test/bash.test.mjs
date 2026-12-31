import {test as nodeTest} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const local=await mkdtemp(join(tmpdir(),'relay-bash-test-'));
nodeTest.after(()=>rm(local,{recursive:true,force:true}));
process.env.RELAY_LOCAL_AGENTS_DIR=local;
const {validateProject,executeWorkflow}=await import('../runners.mjs');
const {setBashPermission,bashEnabled,bashAvailable}=await import('../agents.mjs');
const {types}=await import('../src/workflow.js');
nodeTest('Windows never offers Bash',()=>assert.equal(bashAvailable('win32'),false));
const test=bashAvailable()?nodeTest:nodeTest.skip;
test('Bash is hidden and blocked until explicit local consent, and revocation takes effect immediately',async()=>{
  assert.equal(types.bash.enabled,false);
  assert.equal(bashEnabled(),false);
  assert.throws(()=>setBashPermission({enabled:true,confirmation:'yes'}),/ENABLE BASH/);
  assert.match((await run('echo blocked')).steps[1].message,/execution is disabled/);
  setBashPermission({enabled:true,confirmation:'ENABLE BASH'});
  assert.equal((await run('echo allowed')).steps[1].output,'allowed\n');
  setBashPermission({enabled:false});
  assert.match((await run('echo revoked')).steps[1].message,/execution is disabled/);
});

function permitted(name,options,fn) {
  if (!fn) { fn=options; options={}; }
  test(name,options,async t=>{
    setBashPermission({enabled:true,confirmation:'ENABLE BASH'});
    t.after(()=>setBashPermission({enabled:false}));
    await fn();
  });
}

function run(script,text='',timeoutSeconds='0',signal) {
  const nodes=['text','bash','preview'].map(type=>({
    type,id:type,name:type,x:0,y:0,config:{text,script,timeoutSeconds,enabled:true,confirmation:'ENABLE BASH'}
  }));
  const edges=[{id:'a',source:'text',target:'bash',input:'stdin'},
    {id:'b',source:'bash',target:'preview',input:'value'}];
  const project=validateProject({name:'Bash test',description:'',nodes,edges});
  return executeWorkflow(project,process.cwd(),null,{},signal);
}

permitted('Bash forwards literal stdin and preserves all stdout whitespace without stderr',async()=>{
  const text='  "$HOME" $(echo test) ;\nHola Ω\n\n';
  const result=await run('echo diagnostic >&2\ncat',text);
  assert.equal(result.steps.at(-1).output,text);
});

permitted('Bash pipes into the next node',async()=>{
  const result=await run("tr '[:lower:]' '[:upper:]'",'hello');
  assert.equal(result.steps.at(-1).output,'HELLO');
});

permitted('Bash exposes failed pipeline and skips downstream work',async()=>{
  const result=await run('(echo problem >&2; exit 7) | cat');
  assert.match(result.steps[1].message,/code 7.*problem/);
  assert.equal(result.steps[2].status,'skipped');
});

permitted('Bash enforces timeouts and cancels pipes',{timeout:4500},async()=>{
  const result=await run('sleep 15 | cat','','1');
  assert.match(result.steps[1].message,/timed out/);
  await assert.rejects(run('sleep 15 | cat','','0',AbortSignal.timeout(100)),{name:'TimeoutError'});
});
