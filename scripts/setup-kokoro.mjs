// Download only the published model and voices. Never read a Hugging Face token.
import {paths} from '../paths.mjs';
import {join} from 'node:path';
import {existsSync,createReadStream,createWriteStream} from 'node:fs';
import {mkdir,rename,rm} from 'node:fs/promises';
import {execFileSync,spawnSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {pipeline} from 'node:stream/promises';

const root=join(paths.runtimes,'kokoro');
const python=join(root,paths.python);
const run=(exe,args)=>execFileSync(exe,args,{stdio:'inherit'});
const uv=spawnSync('uv',['--version']).status===0;
await mkdir(paths.runtimes,{recursive:true});
if (!existsSync(python)) {
  if (uv) run('uv',['venv','--python','3.12',root]);
  else run(process.platform==='win32'?'python':'python3',['-m','venv',root]);
}
if (uv) run('uv',['pip','install','--python',python,'kokoro-onnx==0.7.0']);
else run(python,['-m','pip','install','kokoro-onnx==0.7.0']);

async function digest(file) {
  const hash=createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}
for (const [name,sha] of Object.entries({
  'kokoro-v1.0.onnx':'beb0d1848dee9a49da392cc3df26958d46cfa35d321edf434f52949153f0df3a',
  'voices-v1.0.bin':'bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d'
})) {
  const file=join(root,name);
  if (existsSync(file) && await digest(file)===sha) continue;
  console.log('Downloading',name);
  const tmp=file+'.'+randomUUID();
  try {
    const response=await fetch('https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/'+name);
    if (!response.ok) throw Error('Download failed: '+response.status);
    await pipeline(response.body,createWriteStream(tmp,{flags:'wx'}));
    if (await digest(tmp)!==sha) throw Error('Checksum mismatch for '+name);
    await rename(tmp,file);
  } finally { await rm(tmp,{force:true}); }
}
console.log('Kokoro installed in',root,'— restart Relay to use it.');
