import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';

test('bundled Python audio adapters exchange UTF-8 text with Relay',t=>{
  const sample='¿Dónde está España? ¡Qué alegría! Niño, café, pingüino.';
  for (const id of ['cohere-nano','whisper','phonon','piper','kokoro','kitten-pico-es']) {
    const {args}=JSON.parse(readFileSync(new URL('../agents/'+id+'.json',import.meta.url)));
    const flags=args.slice(0,args.findIndex(arg=>arg==='-m'||arg==='{script}'));
    assert.deepEqual(flags,['-I','-X','utf8'],id);
    const probe=spawnSync(process.platform==='win32'?'python':'python3',[...flags,'-c',
      'import sys; assert sys.flags.utf8_mode; sys.stdout.write(sys.stdin.read())'],
      {input:sample,encoding:'utf8',env:{...process.env,LC_ALL:'C',PYTHONUTF8:'0',PYTHONIOENCODING:'cp1252'}});
    if (probe.error?.code==='ENOENT') { t.diagnostic('Python unavailable for runtime probe'); continue; }
    assert.equal(probe.status,0,probe.stderr);
    assert.equal(probe.stdout,sample,id);
  }
});
