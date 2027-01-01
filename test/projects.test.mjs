import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { organize, deleteProject, listProjects, projectVersion, readProject, saveProject } from '../projects.mjs';

async function workspace(t) {
  const root = await mkdtemp(join(tmpdir(), 'relay-projects-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

test('opening, copying and editing a project keeps the original and blank graphs separate', async t => {
  const root = await workspace(t);
  const original = await readProject(root);
  original.groups.push({ id: 'group', name: 'Group', nodeIds: ['brief', 'tone'] });
  await saveProject(root, original);
  const copy = { ...original, name: 'Árbol #2' };
  const { file } = await saveProject(root, copy, undefined, true);
  assert.equal(file, 'Árbol #2.relay.json');
  const restored = await readProject(root, file);
  assert.deepEqual(restored.groups, original.groups);
  assert.deepEqual(restored.edges, original.edges);
  restored.name = 'Edited';
  restored.nodes[0].config.text = 'Different';
  await saveProject(root, restored, file);
  assert.equal((await readProject(root)).name, original.name);
  assert.equal((await readProject(root)).nodes[0].config.text, original.nodes[0].config.text);
  assert.deepEqual(await readProject(root, file), restored);
  const blank = { name: 'New', description: '', nodes: [], edges: [], groups: [] };
  await saveProject(root, blank, undefined, true);
  assert.deepEqual(await readProject(root, 'New.relay.json'), blank);
  assert.deepEqual((await listProjects(root)).projects.map(p => p.name).sort(), [original.name, 'Edited', 'New'].sort());
});

test('a stale tab cannot overwrite a newer graph but can still save a separate copy', async t => {
  const root = await workspace(t);
  const first = await readProject(root);
  const version = projectVersion(first);
  const saved = await saveProject(root, { ...first, name: 'Updated' }, undefined, false, version);
  assert.equal(saved.version, projectVersion(await readProject(root)));
  await assert.rejects(saveProject(root, first, undefined, false, version), { code: 'STALE_PROJECT' });
  const { file } = await saveProject(root, first, undefined, true);
  assert.equal((await readProject(root, file)).name, first.name);
  assert.equal((await readProject(root)).name, 'Updated');
});

test('input flags are node-level booleans across legacy loads, saves, copies and unmarking', async t => {
  const root = await workspace(t);
  const legacy = await readProject(root);
  for (const node of legacy.nodes) delete node.isInput;
  await writeFile(join(root, 'relay.project.json'), JSON.stringify(legacy));
  const graph = await readProject(root);
  assert.ok(graph.nodes.every(node => node.isInput === false));
  graph.nodes[0].isInput = graph.nodes[2].isInput = true;
  await saveProject(root, graph);
  const raw = JSON.parse(await readFile(join(root, 'relay.project.json'), 'utf8'));
  assert.deepEqual(raw.nodes.filter(n => n.isInput === true).map(n => n.id), ['brief', 'folder']);
  assert.ok(raw.nodes.every(n => typeof n.isInput === 'boolean' && !Object.hasOwn(n.config, 'isInput')));
  const { file } = await saveProject(root, { ...raw, name: 'Copy' }, undefined, true);
  const copy = await readProject(root, file);
  assert.deepEqual(copy.nodes, raw.nodes);
  copy.nodes[0].isInput = false;
  await saveProject(root, copy, file);
  assert.equal((await readProject(root, file)).nodes[0].isInput, false);
  assert.equal((await readProject(root)).nodes[0].isInput, true);
  copy.nodes[2].isInput = 'false';
  await assert.rejects(saveProject(root, copy, file), /isInput/);
});

test('duplicate filenames, invalid paths and corrupt files do not replace saved projects', async t => {
  const root = await workspace(t);
  const project = await readProject(root);
  project.name = 'Original';
  const { file } = await saveProject(root, project, undefined, true);
  await assert.rejects(saveProject(root, { ...project, description: 'overwrite' }, undefined, true), /already exists/);
  assert.equal((await readProject(root, file)).description, project.description);
  await assert.rejects(readProject(root, '../example.relay.json'), /Invalid/);
  await assert.rejects(saveProject(root, project, 'package.json'), /Invalid/);
  await assert.rejects(saveProject(root, { ...project, name: '../elsewhere' }, undefined, true), /slashes/);
  await writeFile(join(root, 'broken.relay.json'), '{');
  await assert.rejects(readProject(root, 'broken.relay.json'), /Cannot open/);
  assert.ok((await listProjects(root)).projects.find(p => p.file === 'broken.relay.json').unavailable);
});

test('deleting a listed workflow checks freshness and leaves other files alone', async t => {
  const root = await workspace(t);
  const project = await readProject(root);
  const {file, version} = await saveProject(root, {...project,name:'Test #1'}, undefined, true);
  const listed = async () => (await listProjects(root)).projects.find(p=>p.file===file);
  const {revision} = await listed();
  await assert.rejects(deleteProject(root,'../'+file,revision), /Invalid/);
  await assert.rejects(deleteProject(root,'package.json',revision), /Invalid/);
  await assert.rejects(deleteProject(root,file), /changed/);
  await saveProject(root,project,file);
  await assert.rejects(deleteProject(root,file,revision), /changed/);
  await writeFile(join(root,'output.txt'),'keep');
  await deleteProject(root,file,(await listed()).revision);
  assert.equal(await listed(),undefined);
  await assert.rejects(saveProject(root,project,file,false,version));
  assert.equal(await readFile(join(root,'output.txt'),'utf8'),'keep');
});

test('deleting the saved default restores the unsaved starter',async t=>{
  const root = await workspace(t);
  const starter = await readProject(root);
  await saveProject(root,{...starter,name:'Saved'});
  const [item] = (await listProjects(root)).projects;
  await deleteProject(root,item.file,item.revision);
  assert.equal((await readProject(root)).name,starter.name);
  assert.equal((await listProjects(root)).projects[0].revision,undefined);
});

test('folders persist, moving keeps bookmarks, removing a folder keeps files', async t=>{
  const root=await workspace(t);
  const project=await readProject(root);
  const {file}=await saveProject(root,project,undefined,true);
  const name='Preparación';
  await organize(root,{action:'create',name});
  await assert.rejects(organize(root,{action:'create',name:name.toLowerCase()}));
  await assert.rejects(organize(root,{action:'move',name,file:'../bad.relay.json'}));
  await organize(root,{action:'move',name,file});
  assert.deepEqual((await listProjects(root)).folders,[{name,files:[file]}]);
  await organize(root,{action:'remove',name});
  assert.deepEqual((await listProjects(root)).folders,[]);
  assert.equal((await readProject(root,file)).name,project.name);
  await organize(root,{action:'create',name});
  await organize(root,{action:'move',name,file});
  await deleteProject(root,file,(await listProjects(root)).projects.find(p=>p.file===file).revision);
  assert.deepEqual((await listProjects(root)).folders[0].files,[]);
});
