import {test} from 'node:test';
import assert from 'node:assert/strict';
import {relayPaths} from '../paths.mjs';

test('user paths are independent of checkout and platform specific',()=>{
  const linux=relayPaths('linux','/home/user',{});
  assert.equal(linux.agents,'/home/user/.config/relay/agents');
  assert.equal(linux.runtimes,'/home/user/.local/share/relay/agents');
  const mac=relayPaths('darwin','/Users/user',{});
  assert.equal(mac.engines,'/Users/user/Library/Application Support/Relay/engines');
  assert.equal(mac.runtimes,'/Users/user/Library/Application Support/Relay/Data/agents');
  const win=relayPaths('win32','C:/Users/user',{APPDATA:'D:/Roaming',LOCALAPPDATA:'D:/Local'});
  assert.equal(win.agents.replaceAll('\\','/'),'D:/Roaming/Relay/agents');
  assert.equal(win.runtimes.replaceAll('\\','/'),'D:/Local/Relay/agents');
  assert.equal(win.python,'Scripts/python.exe');
});
test('explicit overrides take precedence over XDG paths',()=>{
  const paths=relayPaths('linux','/home/user',{XDG_CONFIG_HOME:'/cfg',XDG_DATA_HOME:'/data',
    RELAY_LOCAL_AGENTS_DIR:'/custom',RELAY_RUNTIME_DIR:'/venvs'});
  assert.equal(paths.engines,'/cfg/relay/engines');
  assert.equal(paths.agents,'/custom');
  assert.equal(paths.runtimes,'/venvs');
});
