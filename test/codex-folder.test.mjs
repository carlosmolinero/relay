import assert from 'node:assert/strict';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('only an explicit Folder wire switches Codex to the chosen writable workspace', { skip: process.platform === 'win32' }, async t => {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'relay-write-')));
  t.after(() => rm(root, { recursive: true, force: true }));
  const output = join(root, 'render output');
  await mkdir(output);
  await writeFile(join(root, 'codex'), '#!/bin/sh\nprintf "%s\\n" "$PWD" "$@"\ncat\n', { mode: 0o700 });
  const path = process.env.PATH;
  process.env.RELAY_LOCAL_AGENTS_DIR = join(root, 'empty');
  process.env.PATH = root + ':' + path;
  t.after(() => { process.env.PATH = path; });
  const { executeWorkflow, validateProject } = await import('../runners.mjs');
  const project = {
    name: 'Write folder', description: '',
    nodes: [
      { id: 'text', type: 'text', config: { text: 'Write a scene' } },
      { id: 'ref', type: 'folder', config: { path: '.' } },
      { id: 'out', type: 'folder', config: { path: 'render output' } },
      { id: 'agent', type: 'codex', config: {} },
    ].map(node => ({ ...node, name: node.id, x: 0, y: 0 })),
    edges: [
      { id: 'prompt', source: 'text', target: 'agent', input: 'prompt' },
      { id: 'context', source: 'ref', target: 'agent', input: 'context' },
    ],
    groups: [{ id: 'test', name: 'Test', nodeIds: ['text', 'agent'] }],
  };
  const run = async group => (await executeWorkflow(validateProject(project), root, group)).steps.at(-1);
  const before = await run();
  assert.ok(before.output.startsWith(root + '\nexec\n'));
  assert.match(before.output, /--sandbox\nread-only\n/);
  assert.ok(before.output.includes('web_search="cached"'));
  const config=project.nodes.at(-1).config;
  config.webSearch='invalid';
  assert.throws(()=>validateProject(project),/web search/);
  config.webSearch='live';
  config.internetAccess=true;
  const online=await run();
  assert.ok(online.output.includes('web_search="live"'));
  assert.ok(online.output.includes('.extends=":read-only"'));
  assert.ok(online.output.includes('.network.enabled=true'));
  assert.ok(!online.output.includes('workspace-write'));
  config.webSearch='disabled';
  const wire = { id: 'write', source: 'out', target: 'agent', input: 'writeFolder' };
  project.edges.push(wire);
  for (const scope of [null, 'test']) {
    const result = await run(scope);
    assert.ok(result.output.startsWith(output + '\nexec\n'));
    assert.match(result.output, /--sandbox\nworkspace-write\n/);
    assert.ok(result.output.includes('web_search="disabled"'));
    assert.ok(result.output.includes('sandbox_workspace_write.network_access=true'));
    assert.ok(result.output.includes('Reference folder: ' + root + '\n'));
    assert.ok(result.output.includes('Writable working folder: ' + output));
  }
  project.nodes.at(-1).config={};
  assert.ok((await run()).output.includes('sandbox_workspace_write.network_access=false'));
  wire.source = 'text';
  assert.throws(() => validateProject(project), /Invalid connection/);
  wire.source = 'out';
  project.nodes[2].config.path = '';
  assert.equal((await run()).status, 'skipped');
  project.edges.pop();
  assert.equal((await run()).output, before.output);
});
