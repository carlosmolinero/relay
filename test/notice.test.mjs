import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

test('notice matches the README and gates API requests before any workflow can start', {timeout:15000},async t=>{
  const root=await mkdtemp(join(tmpdir(),'relay-ack-'));
  const probe=createServer();
  probe.listen(0,'127.0.0.1');
  await once(probe,'listening');
  const port=probe.address().port;
  await new Promise(resolve=>probe.close(resolve));
  const child=spawn(process.execPath,[fileURLToPath(new URL('../server.mjs',import.meta.url))],{
    cwd:root,env:{...process.env,PORT:String(port),RELAY_LOCAL_AGENTS_DIR:join(root,'local')}
  });
  t.after(async()=>{
    if (child.exitCode===null && !child.signalCode) {
      const exited=once(child,'exit');
      child.kill();
      await exited;
    }
    await rm(root,{recursive:true,force:true});
  });
  await once(child.stdout,'data');
  const url='http://127.0.0.1:'+port;
  const {notice,version}=await (await fetch(url+'/notice.json')).json();
  const readme=await readFile(new URL('../README.md',import.meta.url),'utf8');
  assert.ok(readme.includes(notice.slice(notice.indexOf('Relay can run'))));
  assert.match(await (await fetch(url+'/LICENSE')).text(),/GNU AFFERO GENERAL PUBLIC LICENSE/);
  const headers={'X-Relay':'1'};
  assert.equal((await fetch(url+'/api/project',{headers})).status,428);
  headers['X-Relay-Notice']='old';
  assert.equal((await fetch(url+'/api/run',{method:'POST',headers})).status,428);
  headers['X-Relay-Notice']=version;
  assert.equal((await fetch(url+'/api/project',{headers})).status,200);
});
