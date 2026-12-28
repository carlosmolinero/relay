import {homedir} from 'node:os';
import {posix, win32} from 'node:path';
import {pathToFileURL} from 'node:url';

export function relayPaths(platform=process.platform, home=homedir(), env=process.env) {
  const windows=platform==='win32';
  const {join,isAbsolute}=windows ? win32 : posix;
  const root=(value,fallback)=>value && isAbsolute(value) ? value : fallback;
  let config,data;
  if (windows) {
    config=join(root(env.APPDATA,join(home,'AppData','Roaming')),'Relay');
    data=join(root(env.LOCALAPPDATA,join(home,'AppData','Local')),'Relay');
  } else if (platform==='darwin') {
    config=join(home,'Library','Application Support','Relay');
    data=join(config,'Data');
  } else {
    config=join(root(env.XDG_CONFIG_HOME,join(home,'.config')),'relay');
    data=join(root(env.XDG_DATA_HOME,join(home,'.local','share')),'relay');
  }
  return {
    agents:env.RELAY_LOCAL_AGENTS_DIR || join(config,'agents'),
    engines:env.RELAY_LOCAL_ENGINES_DIR || join(config,'engines'),
    runtimes:root(env.RELAY_RUNTIME_DIR,join(data,'agents')),
    python:windows ? 'Scripts/python.exe' : 'bin/python'
  };
}

export const paths=relayPaths();
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url)
  console.log(JSON.stringify(paths,null,2));
