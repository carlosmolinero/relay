import { mkdir, link, readFile, readdir, rename, rm, lstat, unlink, writeFile } from 'node:fs/promises';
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

async function fileIdentity(path) {
  const info = await lstat(path, { bigint: true });
  if (!info.isFile()) throw new Error('Only regular workflow files can be deleted.');
  return { updated: Number(info.mtimeMs), revision: [info.dev,info.ino,info.size,info.ctimeNs,info.mtimeNs].join('-') };
}

export async function deleteProject(root, file, revision) {
  if (typeof file !== 'string' || file.includes(':')) throw new Error('Invalid project filename.');
  const path = projectPath(root, file);
  const info = await fileIdentity(path);
  if (info.revision !== revision) throw new Error('Workflow changed. Reopen Projects and confirm again.');
  const folders=await readFolders(root);
  if (folders.some(f=>f.files.includes(file))) await organize(root,{action:'move',file,name:''});
  await unlink(path);
  return { deleted: file };
}

export async function listProjects(root) {
  const files = (await readdir(root, { withFileTypes: true }))
    .filter(entry => entry.isFile() && isProjectFile(entry.name)).map(entry => entry.name);
  if (!files.includes(original)) files.push(original);
  const projects = await Promise.all(files.map(async file => {
    const info = await fileIdentity(join(root, file)).catch(() => ({ updated: 0 }));
    try {
      const { name, nodes } = await readProject(root, file);
      return { file, name, count: nodes.length, ...info };
    } catch {
      return { file, name: file, unavailable: true, ...info };
    }
  }));
  return { root, folders:await readFolders(root), projects: projects.sort((a, b) => b.updated - a.updated) };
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

// Keep organization separate from project paths, bookmarks and chat IDs.
async function readFolders(root) {
  try {
    const folders=JSON.parse(await readFile(join(root,'.relay','folders.json'),'utf8'));
    if (!Array.isArray(folders) || folders.some(f=>typeof f?.name!=='string' || !Array.isArray(f.files)))
      throw Error('Invalid workflow folders.');
    return folders;
  } catch(error) {
    if (error.code==='ENOENT') return [];
    throw error;
  }
}

async function writeFolders(root, folders) {
  const dir=join(root,'.relay');
  await mkdir(dir,{recursive:true});
  const temp=join(dir,crypto.randomUUID()+'.tmp');
  try {
    await writeFile(temp,JSON.stringify(folders),{mode:0o600,flag:'wx'});
    await rename(temp,join(dir,'folders.json'));
  } finally { await rm(temp,{force:true}); }
}

export async function organize(root,{action,name,file}) {
  const folders=await readFolders(root);
  if (typeof name!=='string' || name.trim()!==name || name.length>70 || /[\x00-\x1f]/.test(name))
    throw Error('Choose a folder name up to 70 characters.');
  const folder=folders.find(f=>f.name===name);
  if (action==='create') {
    if (!name || folders.some(f=>f.name.toLowerCase()===name.toLowerCase())) throw Error('Choose a unique folder name.');
    folders.push({name,files:[]});
  } else if (action==='move') {
    if (name && !folder) throw Error('Unknown folder.');
    if (typeof file!=='string') throw Error('Missing workflow.');
    await fileIdentity(projectPath(root,file));
    for (const f of folders) f.files=f.files.filter(x=>x!==file);
    if (folder) folder.files.push(file);
  } else if (action==='remove' && folder) {
    folders.splice(folders.indexOf(folder),1);
  } else throw Error('Unknown folder action.');
  await writeFolders(root,folders);
  return {ok:true};
}
