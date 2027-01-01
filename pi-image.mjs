import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdir,mkdtemp,readFile,rename,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {paths} from './paths.mjs';

const exec=promisify(execFile);
const windows=process.platform==='win32';
export const docker=windows?join(process.env.SystemRoot,'System32','wsl.exe'):'docker';
const wsl=['-d','Ubuntu','-u','root','--exec'];
export const prefix=windows?[...wsl,'/usr/bin/docker']:[];
const version='1.12.0';
export const image='relay-pi:'+version;
const archive='pi-linux-x64.tar.gz';
const digest='993e539ef8b49a0b90e6ea2bf343521af1f340917e4bbeef66c30b71711a0966';
const label='ai.relay.pi.sources';
const sources=['Dockerfile.pi','pi-bridge.mjs','pi-tools.mjs'];
const hash=data=>createHash('sha256').update(data).digest('hex');
const options={windowsHide:true,timeout:30000};

export async function snapshot(base=new URL('./scripts/',import.meta.url)){
  const files=await Promise.all(sources.map(async name=>[name,(await readFile(new URL(name,base),'utf8')).replaceAll('\r\n','\n')]));
  return {files,fingerprint:hash(JSON.stringify([image,digest,files]))};
}

async function inspect(){
  try {
    const {stdout}=await exec(docker,[...prefix,'image','inspect','--format','{{json .Config.Labels}}',image],options);
    return JSON.parse(stdout.trim())?.[label]??'';
  } catch(error) {
    if(/no such (image|object)/i.test(error.stderr??'')) return null;
    throw Error(windows?'Start Docker Engine in Ubuntu WSL and check docker access.':'Check that Docker Engine is running and accessible to this user.');
  }
}

async function release(progress){
  const cache=join(paths.runtimes,'relay-pi',version);
  const target=join(cache,archive);
  try {
    const bytes=await readFile(target);
    if(hash(bytes)===digest) return bytes;
  } catch(error) { if(error.code!=='ENOENT') throw error; }
  progress('Downloading and verifying Pi '+version+'…');
  const url='https://github.com/earendil-works/pi/releases/download/v'+version+'/'+archive;
  const response=await fetch(url,{signal:AbortSignal.timeout(180000)});
  if(!response.ok) throw Error('Pi download failed (HTTP '+response.status+').');
  const data=Buffer.from(await response.arrayBuffer());
  if(hash(data)!==digest) throw Error('Pi download did not match the pinned checksum. Build cancelled.');
  await mkdir(cache,{recursive:true});
  const tmp=target+'.'+crypto.randomUUID();
  try {
    await writeFile(tmp,data,{flag:'wx',mode:0o600});
    await rename(tmp,target);
  } finally { await rm(tmp,{force:true}); }
  return data;
}

async function build({files,fingerprint},progress){
  const data=await release(progress);
  const dir=await mkdtemp(join(tmpdir(),'relay-pi-build-'));
  try {
    for(const [name,text] of files) await writeFile(join(dir,name),text);
    await writeFile(join(dir,archive),data);
    progress('Building Pi Docker image…');
    const context=windows?(await exec(docker,[...wsl,'/usr/bin/wslpath','-a','-u',dir],options)).stdout.trim():dir;
    if(!context.startsWith('/')) throw Error('Cannot locate Docker build folder.');
    await exec(docker,[...prefix,'build','--label',label+'='+fingerprint,'-t',image,'-f',context+'/Dockerfile.pi',context],
      {...options,timeout:900000,maxBuffer:8*1024*1024});
  } finally { await rm(dir,{recursive:true,force:true}); }
}

// Concurrent browser tabs and Pi runs share the same check and build.
export function imageManager(ops={snapshot,inspect,build}){
  let pending;
  let state={status:'idle',image,message:'Waiting to check Pi Docker.'};
  const set=(status,message)=>{state={status,image,message};};
  async function update(){
    try {
      set('checking','Checking Pi Docker image…');
      const source=await ops.snapshot();
      const installed=await ops.inspect();
      if(installed!==source.fingerprint){
        const progress=message=>set('building',message);
        progress('Preparing Pi Docker image…');
        await ops.build(source,progress);
        if(await ops.inspect()!==source.fingerprint) throw Error('Could not verify the rebuilt Pi image.');
      }
      set('ready','Pi Docker image is up to date.');
    } catch(error) {
      set('error','Pi Docker unavailable. '+String(error.stderr||error.message).trim().slice(-360));
    }
    return state;
  }
  return {
    status:()=>state,
    check(){
      pending??=update().finally(()=>{pending=undefined;});
      return pending;
    }
  };
}

export const piImage=imageManager();
