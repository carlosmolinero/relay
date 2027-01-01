import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { executeWorkflow, validateProject } from '../runners.mjs';
import { types } from '../src/workflow.js';
import { definitions } from '../agents.mjs';

const graph = () => validateProject({
  name: 'Services', description: '',
  nodes: ['text','one','two'].map(id => ({
    id, type: id === 'text' ? id : 'strata', name: id, x: 0, y: 0, config: { text: 'message', isolatedPi:false }
  })),
  edges: [{ id: 'a', source: 'text', target: 'one', input: 'prompt' },
          { id: 'b', source: 'one', target: 'two', input: 'prompt' }]
});

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'relay-service-'));
  const server = createServer((req, res) => res.end(JSON.stringify({ choices: [{ message: { content: 'external' } }] })));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  const url = 'http://127.0.0.1:' + port;
  const original = definitions.get('strata');
  const launcher = { ...original.launchers['strata4-local'], command: process.execPath, url,
    args: [join(root, 'model.cjs'), String(port)] };
  // These tests use a native mock executable, independent of local Docker settings.
  const agent = { ...original, piDocker:false, piDir:undefined, piServices: [], launchers: { 'strata4-local': launcher } };
  const profile=types.strata;
  types.strata={...profile,piDocker:false};
  definitions.set('strata', agent);
  t.after(async () => {
    types.strata=profile;
    definitions.set('strata', original);
    server.close();
    await rm(root, { force: true, recursive: true });
  });
  const log = join(root, 'events');
  await writeFile(join(root, 'model.cjs'), `
    const log = s => require('fs').appendFileSync(${JSON.stringify(log)},s+'\\n');
    log('start');
    process.on('SIGTERM', () => { log('stop'); process.exit(0) });
    require('http').createServer(async (req,res) => {
      if(req.url === '/health') return res.end('{}');
      if(req.url === '/jobs') {
        log('image');
        return res.end(JSON.stringify({id:'job',status:'complete',path:'mock.png'}));
      }
      let body = '';
      for await (const chunk of req) body += chunk;
      const text = JSON.parse(body).messages[0].content;
      log(text);
      if(text === 'stall') return;
      if(text === 'fail') return res.end('{}');
      res.end(JSON.stringify({choices:[{message:{content:text+'!'}}]}));
    }).listen(+process.argv[2], '127.0.0.1');
  `);
  return { root, agent, launcher, server, log, url };
}

test('existing Strata 4 stays up after both requests', async t => {
  const { root, server } = await fixture(t);
  const project = graph();
  assert.equal(project.nodes[1].config.launcher, 'strata4-local');
  assert.equal(project.nodes[1].config.mode, 'direct');
  const run = await executeWorkflow(project, root);
  assert.equal(run.steps[2].output, 'external');
  assert.ok(server.listening);
});

test('one owned server for two calls, released before the next unrelated step', async t => {
  const { root, server, log } = await fixture(t);
  server.close();
  const project = graph();
  project.nodes.push({ id: 'events', type: 'file', name: 'events', config: { path: log, mode: 'text' } });
  const run = await executeWorkflow(project, root);
  assert.equal(run.status, 'success', JSON.stringify(run.steps));
  assert.equal(run.steps[2].output, 'message!!');
  assert.equal(run.steps[3].output, 'start\nmessage\nmessage!\nstop\n');
});

test('failed request, skipped last consumer and abort all release owned servers', async t => {
  const { root, server, log, launcher } = await fixture(t);
  server.close();
  delete launcher.screen;
  const project = graph();
  project.nodes[0].config.text = 'fail';
  const run = await executeWorkflow(project, root);
  assert.equal(run.steps[2].status, 'skipped');
  assert.equal(await readFile(log, 'utf8'), 'start\nfail\nstop\n');
  project.nodes[0].config.text = 'stall';
  const controller = new AbortController();
  const pending = executeWorkflow(project, root, null, {}, controller.signal);
  for (let i=0; i<100 && !(await readFile(log,'utf8')).includes('stall'); i++) await delay(50);
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.match(await readFile(log,'utf8'), /start\nstall\nstop\n$/);
});

test('Pi runs once with the chosen provider and forwards text to the direct node', async t => {
  const { root, server, log, agent } = await fixture(t);
  server.close();
  agent.pi = join(root, 'mock-pi');
  await writeFile(agent.pi, '#!/bin/sh\necho "$* $(cat)"\n', { mode: 0o755 });
  const project = graph();
  project.nodes[1].config.mode = 'pi';
  const run = await executeWorkflow(project, root);
  assert.match(run.steps[2].output, /--print --no-session --provider strata4 --model qwen4-.* message!/);
  assert.match(await readFile(log,'utf8'), /^start\n--print .*\nstop\n$/);
});

test('sub-workflow releases its model without waiting for excluded consumers', async t => {
  const { root, server, log } = await fixture(t);
  server.close();
  const project = graph();
  project.nodes.push({ id: 'events', type: 'file', name: 'events', config: { path: log, mode: 'text' } });
  project.groups = [{ id: 'group', name: 'part', nodeIds: ['one', 'events'] }];
  const run = await executeWorkflow(project, root, 'group');
  assert.equal(run.steps[1].output, 'start\nmessage\nstop\n');
});

test('MOSS and its helper use foreground servers and release both', async t => {
  const { root, server, launcher, log } = await fixture(t);
  const helper = createServer();
  helper.listen(0, '127.0.0.1');
  await once(helper, 'listening');
  const port = helper.address().port;
  helper.close();
  server.close();
  const original = definitions.get('moss');
  const model = { command: launcher.command, args: launcher.args, url: launcher.url };
  const encoder = { ...model, args: [model.args[0], String(port)], url: 'http://127.0.0.1:' + port };
  definitions.set('moss', { ...original, ...model, services: [encoder] });
  t.after(() => definitions.set('moss', original));
  const project = graph();
  project.nodes.splice(1, 2, { id: 'one', name: 'Image', type: 'moss', config: { width: '512', height: '512' } });
  project.edges.pop();
  const run = await executeWorkflow(project, root);
  assert.equal(run.steps[1].output?.path, 'mock.png', JSON.stringify(run.steps));
  assert.equal(await readFile(log,'utf8'), 'start\nstart\nimage\nstop\nstop\n');
});

test('Pi and direct deadlines can be disabled per node and do not change the agent default', async t => {
  const { root, server, agent } = await fixture(t);
  server.removeAllListeners('request');
  server.on('request', (req, res) => {
    if (req.url === '/health') return res.end('{}');
    setTimeout(() => res.end(JSON.stringify({ choices: [{ message: { content: 'ok' } }] })), 150);
  });
  agent.pi = join(root, 'slow-pi');
  await writeFile(agent.pi, '#!/bin/sh\nsleep 0.15\necho ok\n', { mode: 0o755 });
  agent.timeout = 20;
  const project = graph();
  project.nodes[2].config.mode = 'pi';
  for (const mode of ['direct', 'pi']) {
    project.nodes[1].config.mode = mode;
    const run = await executeWorkflow(project, root);
    assert.match(run.steps[1].message, /timed out.*Execution timeout/);
  }
  project.nodes[1].config.mode = 'direct';
  project.nodes[1].config.timeoutSeconds = 0;
  project.nodes[2].config.timeoutSeconds = '0';
  project.nodes[1].config.startupTimeoutSeconds = '0';
  const saved = validateProject(JSON.parse(JSON.stringify(validateProject(project))));
  assert.equal(saved.nodes[1].config.startupTimeoutSeconds, '0');
  assert.equal(saved.nodes[1].config.timeoutSeconds, '0');
  const run = await executeWorkflow(saved, root);
  assert.equal(run.steps[2].output, 'ok', JSON.stringify(run.steps));
  assert.equal(agent.timeout, 20);
  project.nodes[1].config.timeoutSeconds = '5000';
  assert.equal(validateProject(project).nodes[1].config.timeoutSeconds, '5000');
  for (const bad of ['-2', 'NaN', '1.2', '86401']) {
    project.nodes[1].config.timeoutSeconds = bad;
    assert.throws(() => validateProject(project), /Timeout/);
  }
});

test('live progress surrounds the actual work and never highlights skipped nodes', async t => {
  const { root, server, launcher } = await fixture(t);
  server.close();
  delete launcher.screen;
  const project = graph();
  const events = [];
  const record = (id, status) => events.push([id, status]);
  await executeWorkflow(project, root, null, {}, undefined, record);
  assert.deepEqual(events, ['text','one','two'].flatMap(id => [[id,'running'],[id,'success']]));
  events.length = 0;
  project.nodes[0].config.text = 'fail';
  await executeWorkflow(project, root, null, {}, undefined, record);
  assert.deepEqual(events.slice(2), [['one','running'],['one','error'],['two','skipped']]);
  events.length = 0;
  project.groups = [{ id: 'group', name: 'part', nodeIds: ['two'] }];
  await executeWorkflow(project, root, 'group', {one:'cached'}, undefined, record);
  assert.deepEqual(events, [['two','running'],['two','success']]);
});

test('Strata receives wired images through Join text in Pi and direct modes, never by scanning text', async t => {
  const { root, server, agent, launcher } = await fixture(t);
  const path = join(root, 'test (7).png');
  const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFgAI/ScL1WQAAAABJRU5ErkJggg==', 'base64');
  await writeFile(path, bytes);
  launcher.vision = true;
  agent.pi = join(root, 'mock-pi');
  await writeFile(agent.pi, '#!/bin/sh\nprintf "%s\\n" "$@"\ncat\n', { mode: 0o755 });
  const project = graph();
  project.nodes.pop();
  project.edges = [
    { id: 'a', source: 'text', target: 'join', input: 'first' },
    { id: 'b', source: 'file', target: 'join', input: 'second' },
    { id: 'c', source: 'join', target: 'one', input: 'prompt' }
  ];
  project.nodes.push({id:'file',name:'file',type:'file',config:{path,mode:'path'}},
    {id:'join',name:'join',type:'join',config:{}});
  project.nodes[1].config.mode = 'pi';
  const pi = await executeWorkflow(project, root);
  assert.ok(pi.steps.at(-1).output.includes('\n@' + path + '\nmessage\n\n' + path));
  let content;
  server.removeAllListeners('request');
  server.on('request', async (req, res) => {
    if (req.url === '/health') return res.end('{}');
    let body = '';
    for await (const chunk of req) body += chunk;
    content = JSON.parse(body).messages[0].content;
    res.end(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }));
  });
  project.nodes[1].config.mode = 'direct';
  await executeWorkflow(project, root);
  assert.equal(content[1].image_url.url, 'data:image/png;base64,' + bytes.toString('base64'));
  project.edges = [{ id:'d',source:'text',target:'one',input:'prompt' }];
  project.nodes[0].config.text = path;
  project.nodes.splice(2);
  await executeWorkflow(project, root);
  assert.equal(content, path);
});
