import {paths} from '../paths.mjs';
import {join} from 'node:path';
import {existsSync,readFileSync} from 'node:fs';
import {mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {execFileSync,spawnSync} from 'node:child_process';

const id=process.argv[2];
if (!['phonon','kitten-pico-es'].includes(id)) throw Error('Choose phonon or kitten-pico-es.');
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
  // Avoid the English text frontend, PyTorch and CUDA dependencies.
  install('soundfile','onnxruntime','numpy','espeakng-loader','phonemizer','huggingface_hub','num2words','kitten-text-processing');
  install('--no-deps','kittenml==0.9.9');
  run(python,['-I','-c',`
import hashlib, pathlib, sys, urllib.request
folder = pathlib.Path(sys.argv[1]) / 'model'
folder.mkdir(exist_ok=True)
base = 'https://huggingface.co/KittenML/kitten-tts-2-pico/resolve/a5632deac7d92f6178db814d933eba746a97f2dc/'
for name, digest in {
    'config.json':'1600abd72549d49eca909e12778e3562a7999f2aa90686072952f48a427a63b2',
    'vocab.json':'f96ba7baac25095152c28d9d23bca33685cd7411aad802f9fb1c9a3d2b06d046',
    'voices_es.npz':'832e908c27bc7f8e63dbd96e2a9b15c8e45c7c67b9fe2aff27435887ea2e7c07',
    'kitten_tts_2_pico_es.onnx':'ebb705619f5c3aa8e51b5dc18fe197ad2a4eb016137cb1dad1de81593baa7bee'
}.items():
    path = folder / name
    if path.exists() and hashlib.sha256(path.read_bytes()).hexdigest() == digest:
        continue
    print('Downloading', name, flush=True)
    with urllib.request.urlopen(base+name, timeout=90) as response:
        data = response.read()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError('Checksum mismatch for '+name)
    path.write_bytes(data)
`,root]);
}
console.log('Installed '+id+' in '+root+'. Restart Relay and reload the editor.');
