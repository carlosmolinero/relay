import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

test('Codex outputs reach Preview and stay inside the write folder', { skip: process.platform === 'win32' }, async t => {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'relay-output-')));
  const path = process.env.PATH;
  t.after(async () => { process.env.PATH = path; await rm(root, { recursive: true, force: true }); });
  process.env.PATH = root + ':' + path;
  process.env.RELAY_LOCAL_AGENTS_DIR = join(root, 'empty');
  await writeFile(join(root, 'codex'), '#!/bin/sh\ncat >/dev/null\necho "$PWD/test file.png"\n', { mode: 0o700 });
  const { executeWorkflow, validateProject } = await import('../runners.mjs');
  const folder = join(root, 'output');
  await mkdir(folder);
  const target = join(folder, 'test file.png');
  const config = { outputType: 'image' };
  const nodes = [['text', {text:'draw'}], ['folder', {path:folder}], ['codex', config], ['preview', {}]]
    .map(([type, config]) => ({ id:type, type, config, name:type, x:0, y:0 }));
  const edges = [['text','codex','prompt'], ['codex','preview','value']]
    .map(([source,target,input]) => ({id:input, source,target,input}));
  const project = {name:'output',description:'',nodes,edges};
  const run = async () => (await executeWorkflow(validateProject(project), root)).steps;
  assert.match((await run())[2].message, /Write folder/);
  edges.push({id:'write',source:'folder',target:'codex',input:'writeFolder'});
  await writeFile(target, 'invalid');
  assert.match((await run())[2].message, /PNG/);
  config.outputType = 'file';
  assert.deepEqual((await run())[3].output, {kind:'file',path:target});
  config.outputType = 'image';
  await writeFile(target, Buffer.from('89504e470d0a1a0a','hex'));
  assert.deepEqual((await run())[3].output, {kind:'file',path:target,mediaType:'image/png'});
  await writeFile(join(root,'codex'), '#!/bin/sh\necho "$PWD/../codex"\n');
  assert.match((await run())[2].message, /inside/);
  config.outputType = 'invalid';
  assert.throws(() => validateProject(project), /output type/);
});
