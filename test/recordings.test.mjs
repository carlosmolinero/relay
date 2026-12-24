import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readdir, readFile, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {saveRecording} from '../recordings.mjs';

test('recordings replace only the same workflow and microphone',async t=>{
  const root=await mkdtemp(join(tmpdir(),'relay-mic-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const save=(name,id,data,mime='audio/webm')=>saveRecording(root,name,id,mime,[Buffer.from(data)]);
  const {path}=await save('My project','mic','a');
  await save('My project','mic','b');
  await assert.rejects(save('My project','mic',''),/Empty/);
  assert.equal(await readFile(join(root,path),'utf8'),'b');
  await save('My project','second','c');
  await save('../Other','mic','d');
  await save('My project','mic','e','audio/ogg');
  assert.equal((await readdir(join(root,'.relay/recordings'))).length,3);
  await assert.rejects(save('My project','../bad','f'));
});
