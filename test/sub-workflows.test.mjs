import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { executeWorkflow, validateProject } from '../runners.mjs';
import { exampleWorkflow } from '../src/workflow.js';

function fixture() {
  const project = exampleWorkflow();
  project.nodes.push({ id: 'save', name: 'Write', type: 'save', x: 900, y: 0,
    config: { path: '.', filename: 'output' } });
  project.edges.push({ id: 'write', source: 'prompt', target: 'save', input: 'value' });
  project.groups.push({ id: 'draft', name: 'Draft', nodeIds: ['prompt', 'preview'] });
  return project;
}

test('a test reads current outside inputs and a full run writes once', async t => {
  const root = await mkdtemp(join(tmpdir(), 'relay-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const project = validateProject(fixture());
  project.nodes.find(node => node.id === 'tone').config.text = 'Punchy';
  const run = await executeWorkflow(project, root, 'draft');
  assert.equal(run.status, 'success');
  assert.deepEqual(run.steps.map(step => step.nodeId), ['prompt', 'preview']);
  assert.match(run.steps[1].output, /Punchy/);
  assert.deepEqual(await readdir(root), []);
  const full = await executeWorkflow(project, root);
  assert.equal(full.status, 'success');
  assert.deepEqual(full.steps.map(step => step.nodeId).sort(), project.nodes.map(node => node.id).sort());
  assert.deepEqual(await readdir(root), ['output.txt']);
});

test('outside actions require a cached result and are never launched by the box', async () => {
  const project = fixture();
  project.edges.find(edge => edge.target === 'preview').source = 'save';
  const clean = validateProject(project);
  await assert.rejects(executeWorkflow(clean, '.', 'draft'), /Run “Write” first/);
  const previous = { save: { kind: 'file', path: 'example.txt' } };
  const run = await executeWorkflow(clean, '.', 'draft', previous);
  assert.deepEqual(run.reused, ['Write']);
  assert.deepEqual(run.steps.find(step => step.nodeId === 'preview').output, previous.save);
});

test('legacy projects load and invalid group scopes fail closed', async () => {
  const project = fixture();
  delete project.groups;
  assert.deepEqual(validateProject(project).groups, []);
  await assert.rejects(executeWorkflow(project, '.', 'unknown'), /Unknown sub-workflow/);
  for (const id of ['prompt', 'missing']) {
    const invalid = fixture();
    invalid.groups.push({ id: 'other', name: 'Other', nodeIds: [id] });
    assert.throws(() => validateProject(invalid), /membership/);
  }
});
