import {homedir} from 'node:os';
import {join,isAbsolute} from 'node:path';
import {definitions,executable,managerList} from './agents.mjs';

const presets={
  antigravity:{name:'Google Antigravity CLI',driver:'antigravity',command:'agy'},
  codex:{name:'Codex',driver:'codex',command:'codex'},
  claude:{name:'Claude Code',driver:'text-cli',command:'claude',args:['-p','--output-format','text'],modelFlag:'--model'},
  gemini:{name:'Gemini CLI',driver:'text-cli',command:'gemini',args:['--output-format','text'],modelFlag:'--model'}
};

// Inspect only the requested CLI. No shell, subprocesses, credential reads or directory walks.
export function discoverAgent(id) {
  if (typeof id!=='string' || !Object.hasOwn(presets,id)) throw Error('Choose Codex, Claude Code, Google Antigravity or Gemini CLI.');
  const preset=presets[id];
  const installed=definitions.get(id);
  const existing=managerList('agents',id)[0];
  if (existing && (!installed || installed.driver!==preset.driver || !existing.config))
    throw Error('This ID has a different or invalid definition. Review it in Manage nodes.');
  const home=homedir();
  const candidates=[installed?.command,preset.command,
    join(home,'.local','bin',preset.command),join(home,'.npm-global','bin',preset.command)];
  if (process.platform==='darwin') candidates.push('/opt/homebrew/bin/'+preset.command,'/usr/local/bin/'+preset.command);
  if (id==='codex' && process.platform==='linux') candidates.push('/usr/lib/chatgpt/resources/codex');
  if (id==='antigravity' && process.platform==='win32') candidates.push(join(home,'AppData','Local','agy','bin','agy.exe'));
  if (id==='claude') candidates.push(join(home,'.claude','local','claude'));
  const paths=new Set();
  for (const candidate of candidates) {
    if (!candidate || (!isAbsolute(candidate) && candidate!==preset.command)) continue;
    const path=executable(candidate);
    if (path) paths.add(path);
  }
  return {id,existing:!!existing,config:existing?.config??preset,paths:[...paths]};
}
