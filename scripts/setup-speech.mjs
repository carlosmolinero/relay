import {paths} from '../paths.mjs';
import {join} from 'node:path';
import {existsSync,readFileSync} from 'node:fs';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {execFileSync,spawnSync} from 'node:child_process';

const id=process.argv[2];
if (!['phonon','piper'].includes(id)) throw Error('Choose phonon or piper.');
const root=join(paths.runtimes,id);
const python=join(root,paths.python);
const run=(exe,args,env=process.env)=>execFileSync(exe,args,{stdio:'inherit',env});
const uv=spawnSync('uv',['--version']).status===0;
await mkdir(paths.runtimes,{recursive:true});
if (!existsSync(python)) {
  if (uv) run('uv',['venv','--python','3.12',root]);
  else run(process.platform==='win32'?'python':'python3',['-m','venv',root]);
}
function install(...args) {
  if (uv) run('uv',['pip','install','--python',python,...args]);
  else run(python,['-m','pip','install',...args]);
}
if (id==='phonon') {
  install('ptts==0.10.0');
  const config=JSON.parse(readFileSync(new URL('../agents/phonon.json',import.meta.url)));
  const temp=await mkdtemp(join(tmpdir(),'relay-phonon-'));
  try {
    for (const voice of Object.keys(config.voices)) {
      console.log('Caching '+voice);
      run(python,['-I','-X','utf8','-m','ptts','--lang','en','--voice',voice,'Hello.',
        '-o',join(temp,voice+'.wav')],{...process.env,HF_HOME:join(root,'hf')});
    }
  } finally { await rm(temp,{recursive:true,force:true}); }
} else {
  install('piper-tts==1.9.2');
  run(python,['-I','-X','utf8','-m','piper.download_voices','--data-dir',root,
    ...Object.keys(JSON.parse(readFileSync(new URL('../agents/piper.json',import.meta.url))).voices)]);
}
console.log('Installed '+id+' in '+root+'. Restart Relay and reload the editor.');
