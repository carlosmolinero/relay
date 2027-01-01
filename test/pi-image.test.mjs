import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {imageManager,snapshot} from '../pi-image.mjs';

test('fingerprint ignores unrelated files and Windows line endings but tracks every build input',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'relay-fingerprint-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const base=pathToFileURL(dir+sep);
  const real=await snapshot();
  for(const [name,text] of real.files) await writeFile(join(dir,name),text.replaceAll('\n','\r\n'));
  await writeFile(join(dir,'workflow.relay.json'),'private');
  assert.deepEqual(await snapshot(base),real);
  for(const [name,text] of real.files){
    await writeFile(join(dir,name),text+'changed');
    assert.notEqual((await snapshot(base)).fingerprint,real.fingerprint);
    await writeFile(join(dir,name),text);
  }
});

test('one verified build handles concurrent requests, later checks skip unchanged images',async()=>{
  for(const initial of [null,'','old']){
    let installed=initial, builds=0;
    const manager=imageManager({snapshot:async()=>({fingerprint:'new'}),inspect:async()=>installed,
      build:async source=>{builds++; installed=source.fingerprint;}});
    const first=manager.check();
    assert.equal(first,manager.check());
    assert.equal((await first).status,'ready');
    assert.equal((await manager.check()).status,'ready');
    assert.equal(builds,1);
  }
});

test('Docker failure or stale verification never reports ready and retry is supported',async()=>{
  let online=false,installed='old',builds=0;
  const manager=imageManager({snapshot:async()=>({fingerprint:'new'}),
    inspect:async()=>{if(!online)throw Error('offline');return installed;},
    build:async()=>{if(++builds===2)installed='new';}});
  assert.equal((await manager.check()).status,'error');
  assert.equal(builds,0);
  online=true;
  assert.equal((await manager.check()).status,'error');
  assert.equal((await manager.check()).status,'ready');
});
