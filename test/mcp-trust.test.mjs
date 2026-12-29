import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadAgents} from '../agents.mjs';
import {mcpOverrides} from '../runners.mjs';

test('only local, matching MCP launch settings receive approval',async t=>{
  const root=await mkdtemp(join(tmpdir(),'relay-trust-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const local=join(root,'local'), command=join(root,'cli');
  await mkdir(local);
  const bridge={command:process.execPath,args:['bridge']};
  const mock=transport=>writeFile(command,`#!/bin/sh
echo '${JSON.stringify({enabled:true,transport:{type:'stdio',...bridge,...transport}})}'
`,{mode:0o700});
  await mock({});
  await writeFile(join(root,'codex.json'),JSON.stringify({name:'Codex',driver:'codex',command,trustedMcpServers:{download:bridge}}));
  const options=()=>mcpOverrides(loadAgents(root,local).definitions.get('codex'),root,t.signal);
  assert.deepEqual(await options(),[]);
  await writeFile(join(local,'codex.json'),JSON.stringify({trustedMcpServers:{mine:bridge}}));
  const plain=loadAgents(root,local).definitions.get('codex');
  await assert.rejects(mcpOverrides(plain,root,t.signal,true),/trusted browser MCP/);
  await writeFile(join(local,'codex.json'),JSON.stringify({browserMcpServer:'mine',trustedMcpServers:{mine:bridge}}));
  const browser=loadAgents(root,local).definitions.get('codex');
  assert.deepEqual(await mcpOverrides(browser,root,t.signal),['-c','mcp_servers.mine.enabled=false']);
  assert.ok((await mcpOverrides(browser,root,t.signal,true)).includes('mcp_servers.mine.default_tools_approval_mode="approve"'));
  await mock({args:['changed']});
  await assert.rejects(mcpOverrides(browser,root,t.signal,true),/launch settings/);
  await mock({});
  await writeFile(join(local,'codex.json'),JSON.stringify({trustedMcpServers:{mine:bridge}}));
  const result=await options();
  assert.ok(result.includes('mcp_servers.mine.default_tools_approval_mode="approve"'));
  assert.ok(!result.join(' ').includes('download'));
  bridge.runtimeDirectory='/run/user/1000';
  await writeFile(join(local,'codex.json'),JSON.stringify({trustedMcpServers:{mine:bridge}}));
  assert.ok((await options()).includes('mcp_servers.mine.env.XDG_RUNTIME_DIR="/run/user/1000"'));
  await mock({env:{XDG_RUNTIME_DIR:bridge.runtimeDirectory}});
  assert.ok((await options()).includes('mcp_servers.mine.env.XDG_RUNTIME_DIR="/run/user/1000"'));
  await mock({env:{XDG_RUNTIME_DIR:'/other'}});
  await assert.rejects(options(),/launch settings/);
  delete bridge.runtimeDirectory;
  await writeFile(join(local,'codex.json'),JSON.stringify({trustedMcpServers:{mine:bridge}}));
  for(const change of [{args:['other']},{command:'/unrelated'},{env:{OTHER:'1'}},{cwd:root},{type:'http'}]){
    await mock(change);
    await assert.rejects(options(),/launch settings/);
  }
});
