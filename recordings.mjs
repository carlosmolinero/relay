import {createHash, randomUUID} from 'node:crypto';
import {mkdir, rename, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const formats = new Map([['audio/webm','webm'],['audio/ogg','ogg'],['audio/mp4','m4a']]);
const directory = join('.relay','recordings');

export function recordingPath(name, id, ext) {
  if (!name?.trim() || name.length > 70 || !/^[\w-]{1,80}$/.test(id ?? '')) {
    throw new Error('Missing workflow or microphone ID. Refresh Relay and try again.');
  }
  let label = name.replace(/[%/\\\x00-\x1f]/g, c => '%' + c.charCodeAt(0).toString(16).padStart(2,'0'));
  if (Buffer.byteLength(label) > 160) label = createHash('sha256').update(name).digest('hex');
  return join(directory, label + ' [' + id + '].' + ext);
}

export async function saveRecording(root, name, id, mime, request) {
  const ext = formats.get(mime);
  if (!ext) throw new Error('Unsupported recording format. Try a browser with WebM audio.');
  const path = recordingPath(name,id,ext);
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 64*1024*1024) throw new Error('Recording exceeds 64 MB.');
    chunks.push(chunk);
  }
  if (!size) throw new Error('Empty recording.');
  await mkdir(join(root,directory),{recursive:true,mode:0o700});
  const temporary = join(root,directory,randomUUID()+'.tmp');
  try {
    await writeFile(temporary,Buffer.concat(chunks),{flag:'wx',mode:0o600});
    await rename(temporary,join(root,path));
    for (const other of formats.values()) {
      if (other !== ext) await rm(join(root,recordingPath(name,id,other)),{force:true});
    }
    return {path};
  } finally {
    await rm(temporary,{force:true});
  }
}
