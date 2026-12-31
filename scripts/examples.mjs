// Make editable copies without ever replacing the user's projects.
import {bashEnabled} from '../agents.mjs';
import {constants} from 'node:fs';
import {copyFile,mkdir,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
const folder=fileURLToPath(new URL('../examples/workflows/',import.meta.url));
for (const name of await readdir(folder)) {
  if (name==='bash-demo.relay.json' && !bashEnabled()) continue;
  if (!name.endsWith('.relay.json')) continue;
  try {
    await copyFile(join(folder,name),join(process.cwd(),name),constants.COPYFILE_EXCL);
    console.log('Created',name);
  } catch (error) {
    if (error.code!=='EEXIST') throw error;
    console.log('Kept existing',name);
  }
}
await mkdir('codex-images',{recursive:true});
