import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, writeFile, link, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {containerArgs, permittedTools, callTool} from '../pi-docker.mjs';
import register from '../scripts/pi-tools.mjs';

test('Pi starts offline and can write only when granted a folder',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'relay pi '));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const flags=await containerArgs('example',dir,false,false);
  assert.equal(flags[flags.indexOf('--network')+1],'none');
  assert.match(flags[flags.indexOf('--mount')+1],/,readonly$/);
  assert.ok(flags.includes('--read-only'));
  const rw=await containerArgs('example',dir,true,true);
  assert.ok(rw.includes('bridge'));
  assert.doesNotMatch(rw[rw.indexOf('--mount')+1],/,readonly/);
  if(process.platform==='win32'){
    const both=await containerArgs('example',dir,true,false,true);
    assert.ok(both.includes('type=bind,src=/mnt/c,dst=/mnt/c,readonly,bind-recursive=disabled'));
    assert.equal(both.filter(x=>x==='--mount').length,2);
    assert.doesNotMatch(both[both.lastIndexOf('--mount')+1],/,readonly/);
    const driveOnly=await containerArgs('example',undefined,false,false,true);
    assert.equal(driveOnly.filter(x=>x==='--mount').length,1);
    assert.match(driveOnly[driveOnly.indexOf('--mount')+1],/,readonly,/);
  }
  await writeFile(join(dir,'a'),'x');
  await link(join(dir,'a'),join(dir,'b'));
  await assert.rejects(containerArgs('example',dir,true,false),/links/);
});

test('Pi bridge rejects unapproved servers and arbitrary code',async()=>{
  const tools=permittedTools({blenderAccess:true},{blender:{},cadcraft:{}});
  assert.ok(tools.some(t=>t.name==='blender_get_objects_summary'));
  for(const name of ['blender_execute_blender_code','cadcraft_list_commands','cadcraft_save'])
    await assert.rejects(callTool(tools,{}, {name,args:{}},new AbortController().signal),/denied/);
});

test('Pi path hook translates Windows paths and blocks traversal',()=>{
  let hook;
  process.env.RELAY_FOLDER='C:\\Example\\My Project';
  process.env.RELAY_TOOLS='[]';
  process.env.RELAY_DRIVE='0';
  register({on:(_,fn)=>hook=fn,registerTool(){}});
  const input={path:'C:\\Example\\My Project\\file one.txt'};
  hook({toolName:'write',input});
  assert.ok(input.path.endsWith('/file one.txt'));
  for(const path of ['C:\\other\\a.txt','..\\a.txt','D:\\other','/etc/passwd']){
    assert.ok(hook({toolName:'read',input:{path}}).block);
  }
  process.env.RELAY_DRIVE='1';
  const ref={path:'C:\\Other\\a.txt'};
  assert.ok(hook({toolName:'write',input:{...ref}}).block);
  hook({toolName:'read',input:ref});
  assert.equal(ref.path,'/mnt/c/Other/a.txt');
});

test('Pi system instructions follow the effective write folder and read-only state',async()=>{
  const {piWorkspacePrompt}=await import('../pi-docker.mjs');
  const first='C:/Projects/First',second='D:/Second Project';
  assert.match(piWorkspacePrompt(first,true),/inside a Docker container/);
  const updated=piWorkspacePrompt(second,true);
  assert.ok(updated.includes('only allowed write location is '+second));
  assert.ok(!updated.includes(first));
  for(const path of [undefined,first])assert.match(piWorkspacePrompt(path,false),/No write location is authorized/);
});

test('required Docker overrides legacy Pi memory settings for every launcher',async()=>{
  const {registerAgents}=await import('../src/workflow.js');
  const {validateProject}=await import('../runners.mjs');
  registerAgents([{id:'isolated-test',name:'Isolated',driver:'strata',piDocker:true,launcher:'first',mode:'pi'}]);
  for(const launcher of ['first','second']){
    const node={id:'n',type:'isolated-test',name:'',x:0,y:0,config:{launcher,mode:'pi',isolatedPi:false,sharedPiMemory:true,reuseSession:true}};
    const {config}=validateProject({name:'Test',description:'',nodes:[node],edges:[]}).nodes[0];
    assert.equal(config.isolatedPi,true);
    assert.equal(config.sharedPiMemory,false);
    assert.equal(config.reuseSession,true);
  }
});

test('Pi preserves POSIX filenames and never grants Windows drive access on Linux',t=>{
  for(const [key,value] of Object.entries({RELAY_FOLDER:'/home/user/Área local',RELAY_TOOLS:'[]',RELAY_DRIVE:'1'})){
    const old=process.env[key];
    t.after(()=>{if(old===undefined) delete process.env[key];else process.env[key]=old;});
    process.env[key]=value;
  }
  let hook;
  register({on:(_,fn)=>hook=fn,registerTool(){}});
  for(const file of ['niño 1.txt','literal\\name.txt','C:\\Users\\file.txt']){
    const input={path:file};
    assert.equal(hook({toolName:'write',input}),undefined);
    assert.ok(input.path.endsWith('/'+file));
  }
  for(const file of ['../other','/mnt/c/Users/file.txt','/etc/passwd'])
    assert.ok(hook({toolName:'read',input:{path:file}}).block);
});
