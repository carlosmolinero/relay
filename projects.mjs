import { link, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { validateProject } from './runners.mjs';
import { exampleWorkflow } from './src/workflow.js';

const original = 'relay.project.json';

export function projectVersion(project) {
  return '"' + createHash('sha256').update(JSON.stringify(project)).digest('hex') + '"';
}

function isProjectFile(file) {
  return file === original || (/^[^./\\\x00-\x1f][^/\\\x00-\x1f]*\.relay\.json$/u.test(file) && Buffer.byteLength(file) <= 255);
}

function projectPath(root, file) {
  if (!isProjectFile(file)) throw new Error('Invalid project filename.');
  return join(root, file);
}

export async function readProject(root, file = original) {
  const path = projectPath(root, file);
  try {
    return validateProject(JSON.parse(await readFile(path, 'utf8')));
  } catch (error) {
    if (error.code === 'ENOENT' && file === original) return exampleWorkflow();
    throw new Error('Cannot open ' + file + '. Check the project file.');
  }
}

export async function listProjects(root) {
  const files = (await readdir(root, { withFileTypes: true }))
    .filter(entry => entry.isFile() && isProjectFile(entry.name)).map(entry => entry.name);
  if (!files.includes(original)) files.push(original);
  const projects = await Promise.all(files.map(async file => {
    try {
      const { name, nodes } = await readProject(root, file);
      const info = await stat(join(root, file)).catch(() => null);
      return { file, name, count: nodes.length, updated: info?.mtimeMs ?? 0 };
    } catch {
      return { file, name: file, unavailable: true, updated: 0 };
    }
  }));
  return { root, projects: projects.sort((a, b) => b.updated - a.updated) };
}

export async function saveProject(root, project, file = original, create = false, expectedVersion) {
  const clean = validateProject(project);
  if (create) {
    file = clean.name.trim() + '.relay.json';
    if (!isProjectFile(file)) throw new Error('Choose a shorter name without slashes or a leading dot.');
  }
  const path = projectPath(root, file);
  if (!create && expectedVersion && projectVersion(await readProject(root, file)) !== expectedVersion) {
    const error = new Error('This project changed elsewhere. Use Save as to keep your edits in a copy, or reload for the latest version.');
    error.code = 'STALE_PROJECT';
    throw error;
  }
  const temporary = join(root, '.relay-' + crypto.randomUUID() + '.tmp');
  try {
    await writeFile(temporary, JSON.stringify(clean, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    // Publish new files exclusively so Save As can never overwrite another graph.
    if (create) await link(temporary, path);
    else await rename(temporary, path);
    return { file, saved: true, version: projectVersion(clean) };
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error('A project with that filename already exists. Choose another name.');
    throw error;
  } finally {
    await rm(temporary, { force: true });
  }
}
