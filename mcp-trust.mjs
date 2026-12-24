import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID} from 'node:crypto';
import {definitions,executable,pathEnv,saveMcpTrust} from './agents.mjs';

const run=promisify(execFile);
const reviews=new Map();
const valid=name=>typeof name==='string' && /^[a-zA-Z0-9_][a-zA-Z0-9_-]*$/.test(name) && !(name in Object.prototype);

function unavailable(server) {
  if (!server) return 'Saved in Relay but absent from the current Codex list. Refresh or revoke this entry.';
  if (!server.enabled) return 'Disabled in Codex. Enable it there before reviewing.';
  const t=server.transport;
  if (t?.type!=='stdio') return 'Remote or unsupported transport. Manage permissions in Codex.';
  if (t.cwd) return 'Uses a custom working directory that Relay cannot verify.';
  if (t.env_vars?.length || Object.keys(t.env??{}).some(k=>k!=='XDG_RUNTIME_DIR'))
    return 'Uses additional environment variables that Relay cannot verify. Manage permissions in Codex.';
  return 'Executable not found or unsupported launch arguments. Check your Codex settings.';
}

let adding=false;
async function register(agent,name,command,args,busy) {
  if (adding) throw Error('A registration is in progress.');
  if (typeof command!=='string' || !command.trim() || command.includes('\0') ||
      !Array.isArray(args) || args.some(a=>typeof a!=='string'||a.includes('\0')))
    throw Error('Enter a local executable and one argument per line.');
  const resolved=executable(command.trim());
  if (!resolved) throw Error('Executable not found. Browse to an installed program or use its name on PATH.');
  adding=true;
  try {
    const current=await query(agent,['list']);
    if (Object.hasOwn(agent.trustedMcpServers??{},name) || current.some(s=>s.name===name))
      throw Error('This name already exists. Choose a new name or review the existing entry.');
    if (busy() || agent!==definitions.get('codex')) throw Error('Codex is busy or settings changed. Refresh and retry.');
    try {
      await run(agent.command,['mcp','add',name,'--',resolved,...args],{env:pathEnv,timeout:10000,windowsHide:true});
    } catch {throw Error('Codex could not register the server. Refresh the list and check your Codex configuration.');}
    return {ok:true};
  } finally {adding=false;}
}

export function localBridge(server) {
  const t=server?.transport;
  if (!server?.enabled || t?.type!=='stdio' || typeof t.command!=='string' || t.cwd || t.env_vars?.length ||
      Object.keys(t.env??{}).some(k=>k!=='XDG_RUNTIME_DIR') ||
      !Array.isArray(t.args??[]) || !(t.args??[]).every(arg=>typeof arg==='string')) return;
  const command=executable(t.command);
  if (!command) return;
  const bridge={command,args:t.args??[]};
  if (t.env?.XDG_RUNTIME_DIR!==undefined) bridge.runtimeDirectory=t.env.XDG_RUNTIME_DIR;
  return bridge;
}

export function matchesBridge(bridge,saved) {
  return !!bridge && !!saved && bridge.command===saved.command &&
    JSON.stringify(bridge.args)===JSON.stringify(saved.args) &&
    (bridge.runtimeDirectory===undefined || bridge.runtimeDirectory===saved.runtimeDirectory);
}

async function query(agent,args) {
  if (!agent?.enabled || agent.driver!=='codex') throw Error('Enable the Codex node first.');
  try {
    const {stdout}=await run(agent.command,['mcp',...args,'--json'],{env:pathEnv,timeout:10000,windowsHide:true});
    return JSON.parse(stdout);
  } catch {
    throw Error('Cannot read Codex MCP settings. Check the Codex executable and server configuration.');
  }
}

// Return names only during discovery. Show arguments only after explicit review.
export async function trustRequest({action,name,token,command,args},busy=()=>false) {
  const agent=definitions.get('codex');
  const trusted=agent?.trustedMcpServers??{};
  if (action==='list') {
    let servers=[],warning='';
    try { servers=await query(agent,['list']); } catch(error) { warning=error.message; }
    const entries=new Map(servers.filter(s=>valid(s.name)).map(s=>[s.name,s]));
    const names=new Set([...Object.keys(trusted),...entries.keys()]);
    return {warning,servers:[...names].map(name=>{
      const bridge=localBridge(entries.get(name));
      const saved=Object.hasOwn(trusted,name);
      return {name,saved,reason:bridge?'':unavailable(entries.get(name)),eligible:!!bridge,matched:saved && matchesBridge(bridge,trusted[name])};
    })};
  }
  if (!valid(name)) throw Error('Invalid MCP name.');
  if (busy()) throw Error('Wait for the workflow to finish.');
  if (action==='add') return register(agent,name,command,args,busy);
  if (action==='revoke') return saveMcpTrust(name,null);
  if (!['review','trust'].includes(action)) throw Error('Unknown MCP action.');
  const server=await query(agent,['get',name]);
  const bridge=localBridge(server);
  if (agent!==definitions.get('codex') || server.name!==name || !bridge) throw Error('Server unavailable or unsupported. Refresh MCP trust.');
  const now=Date.now();
  for (const [key,item] of reviews) if (now>=item.until) reviews.delete(key);
  if (action==='review') {
    const key=randomUUID();
    if (reviews.size>=32) reviews.delete(reviews.keys().next().value);
    reviews.set(key,{name,bridge,agent,until:now+120000});
    return {token:key,bridge};
  }
  const item=reviews.get(token);
  reviews.delete(token);
  if (item?.agent!==agent || item.name!==name || JSON.stringify(item.bridge)!==JSON.stringify(bridge))
    throw Error('Review expired or launch settings changed. Review again.');
  if (busy()) throw Error('Wait for the workflow to finish.');
  return saveMcpTrust(name,bridge);
}
