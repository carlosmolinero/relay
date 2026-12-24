import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

test('local definitions drive the library and execute with graph data only', async t => {
  const root = await mkdtemp(join(tmpdir(), 'relay-agents-'));
  t.after(() => rm(root, { force: true, recursive: true }));
  const local = join(root, 'local');
  await mkdir(local);
  const define = (id, value) => writeFile(join(local, id + '.json'), JSON.stringify(value));
  await define('codex', { model: 'local-default' });
  await define('strata', { enabled: false });
  await define('absent', { name: 'Absent', driver: 'text-cli', command: join(root, 'missing-tool') });
  await define('custom', { name: 'Local text', driver: 'text-cli', model: 'local-llm', command: process.execPath,
    args: ['-e', 'process.stdout.write(process.argv[1] + " " + require("fs").readFileSync(0, "utf8"))', '{model}'] });
  await define('picture', { name: 'Test image', driver: 'image-cli', command: process.execPath, width: 768,
    args: ['-e', 'const b=Buffer.alloc(24);b.write("89504e470d0a1a0a","hex");b.writeUInt32BE(+process.argv[2],16);b.writeUInt32BE(+process.argv[3],20);require("fs").writeFileSync(process.argv[1],b)',
      '{output}', '{width}', '{height}', '{prompt}'] });
  process.env.RELAY_LOCAL_AGENTS_DIR = local;
  const { executeWorkflow, validateProject } = await import('../runners.mjs');
  const { types, inputs } = await import('../src/workflow.js');
  const { catalog, definitions, errors, loadAgents } = await import('../agents.mjs');
  assert.deepEqual(errors, []);
  assert.equal(types.codex.model, 'local-default');
  assert.equal(types.strata.enabled, false);
  assert.match(types.absent.problem, /missing-tool/);
  assert.equal(types.custom.group, 'Agents');
  assert.equal(types.picture.group, 'Image models');
  assert.deepEqual(inputs({ type: 'picture' }), ['prompt','width','height','seed']);
  assert.ok(catalog.every(entry => !entry.args && !entry.command));
  assert.ok(definitions.get('custom').command);
  const graph = validateProject({
    name: 'Custom', description: '',
    nodes: ['text', 'custom', 'picture', 'strata', 'absent'].map(type => ({ id: type, type, name: type, x: 0, y: 0,
      config: type === 'text' ? { text: 'a $literal {seed} & b' } : { command: 'ignored', args: 'ignored' } })),
    edges: ['custom','picture','absent'].map(target => ({ id: target, source: 'text', target, input: 'prompt' })),
  });
  assert.deepEqual(graph.nodes[1].config, { model: '' });
  const result = await executeWorkflow(graph, root);
  const steps = Object.fromEntries(result.steps.map(step => [step.nodeId, step]));
  assert.equal(steps.custom.output, 'local-llm a $literal {seed} & b');
  assert.equal(steps.picture.output.width, 768);
  assert.equal(steps.picture.output.model, 'Test image');
  assert.equal((await readFile(steps.picture.output.path)).readUInt32BE(20), 512);
  assert.match(steps.strata.message, /Disabled/);
  assert.match(steps.absent.message, /missing-tool/);
  await define('unsafe', { name: 'Invalid', driver: 'moss', url: 'http://example.org', preset: 'test' });
  await define('text', { name: 'Collision', driver: 'codex', command: 'codex' });
  await define('bad', { name: 'Invalid', driver: 'image-cli', command: 'missing', args: ['{output}', '{unknown}'] });
  const check = loadAgents(join(root, 'empty'), local);
  assert.ok(check.errors.some(line => line.includes('local HTTP')));
  assert.ok(check.errors.some(line => line.includes('reserved')));
  assert.ok(check.errors.some(line => line.includes('placeholder')));
  assert.ok(check.definitions.has('custom'));
});
