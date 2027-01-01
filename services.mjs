import { spawn } from 'node:child_process';
import { access, readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { definitions, pathEnv } from './agents.mjs';

function needed(node) {
  const agent = definitions.get(node.type);
  if (!agent?.enabled) return [];
  if (agent.driver === 'moss') return [...agent.services, agent];
  if (agent.driver !== 'strata' || !Object.hasOwn(agent.launchers, node.config.launcher)) return [];
  return [agent.launchers[node.config.launcher], ...(node.config.mode === 'pi' ? agent.piServices : [])];
}

async function health(url, signal) {
  try {
    const response = await fetch(url + '/health', {
      redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(2000)])
    });
    await response.body?.cancel();
    return response.ok ? 'ready' : 'busy';
  } catch (error) {
    signal.throwIfAborted();
    // Timeouts and HTTP errors can mean a model is still loading.
    return error.cause?.code === 'ECONNREFUSED' ? 'offline' : 'busy';
  }
}

function launch(service, root) {
  const { command, args, screen } = service;
  // -D -m keeps Screen itself as a child. Never look up or quit a session by name.
  const child = spawn(screen ? 'screen' : command, screen ?
    ['-D', '-m', '-S', screen + '-relay-' + crypto.randomUUID(), command, ...args] : args,
    { cwd: root, env: { ...pathEnv, ...service.env, RELAY_OWNER_PID:String(process.pid) }, windowsHide:true, detached: true, stdio: ['ignore', 'ignore', 'pipe'] });
  const state = { child, screen, error: '', exited: false };
  child.stderr.on('data', data => { state.error = (state.error + data).slice(-1500); });
  child.on('error', error => { state.error = error.message; state.exited = true; });
  child.on('exit', () => { state.exited = true; });
  return state;
}

// A private Linux Screen window runs its command in a separate process group.
// Identify it through our own child, never by port, model name or an old PID.
async function windowGroup(state) {
  const pid = state.child.pid;
  if (!state.screen || !pid || state.exited) return;
  try {
    const children = await readFile('/proc/' + pid + '/task/' + pid + '/children', 'utf8');
    const first = Number(children.trim().split(/\s+/)[0]);
    if (first > 1 && !state.exited) return first;
  } catch { /* Screen may already have exited. */ }
}

function signalGroup(pid, signal) {
  try { process.kill(-pid, signal); return true; }
  catch (error) { if (error.code !== 'ESRCH') throw error; return false; }
}

async function stop(state) {
  if (!state?.child.pid || state.exited) return;
  const group = process.platform === "win32" ? undefined : state.screen ? await windowGroup(state) : state.child.pid;
  if (state.exited) return;
  if (!group || !signalGroup(group, 'SIGTERM')) state.child.kill('SIGTERM');
  for (let i = 0; i < 100; i++) {
    if (state.exited && (!group || !signalGroup(group, 0))) return;
    await delay(100);
  }
  if (group) signalGroup(group, 'SIGKILL');
  if (!state.exited) state.child.kill('SIGKILL');
}

// Only opt-in servers this process spawned may outlive a workflow.
const warm = new Map();
const active = new Map(), stopping = new Map();
export async function useLocalServer(url,request) {
  while (stopping.has(url)) await stopping.get(url);
  active.set(url,(active.get(url) || 0)+1);
  try { return await request(); }
  finally {
    if (active.get(url)===1) active.delete(url);
    else active.set(url,active.get(url)-1);
  }
}
export async function stopLocalServer(type, launcher) {
  const agent = definitions.get(type);
  if (agent?.driver !== 'strata' || !Object.hasOwn(agent.launchers,launcher)) throw Error('Unknown launcher.');
  const url = agent.launchers[launcher].url;
  if (active.has(url)) throw Error('Strata is in use. Connect Stop Strata after the last request.');
  if (stopping.has(url)) return stopping.get(url);
  const state = warm.get(url);
  if (!state) return false;
  const task=stop(state).then(()=>{
    if (warm.get(url)===state) warm.delete(url);
    return true;
  }).finally(()=>stopping.delete(url));
  stopping.set(url,task);
  return task;
}
export async function closeLocalServers() {
  await Promise.all([...warm.values()].map(stop));
  warm.clear();
}

// The HTTP runner serializes workflows. Count only scheduled nodes, including
// skipped steps when releasing, excluding cached upstream sub-workflow outputs.
export function workflowServices(nodes, root, signal) {
  const remaining = new Map();
  const owned = new Map();
  for (const node of nodes) for (const { url } of needed(node)) {
    remaining.set(url, (remaining.get(url) || 0) + 1);
  }
  async function ensure(service, timeout) {
    const { url } = service;

    const deadline = timeout ? Date.now() + timeout : Infinity;
    while (Date.now() < deadline) {
      signal.throwIfAborted();
      const status = await health(url, signal);
      // A parallel iteration may have started this service while health was pending.
      let state = owned.get(url);
      if (state?.exited) throw new Error('Server exited at ' + url + '. ' + state.error);
      if (status === 'ready') {
        if (service.checkModel) {
          const response=await fetch(url+'/v1/models',{redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(5000)])});
          if (!response.ok || !(await response.json()).data?.some(m=>m.id===service.model))
            throw Error('Expected '+service.model+' at '+url+'. Check the model alias or choose another port.');
        }
        if (state && service.keepAlive) {
          owned.delete(url);
          warm.set(url,state);
          state.child.once('exit',()=>{ if (warm.get(url)===state) warm.delete(url); });
        }
        return;
      }
      if (!state && status === 'offline') {
        if (!service.command) throw new Error('Start the local server at ' + url + '.');
        for (const file of service.modelFiles ?? []) await access(file);
        signal.throwIfAborted();
        if (owned.has(url)) continue;
        if (warm.has(url)) throw Error('The local server is unavailable. Stop it in the Inspector and retry.');
        state = launch(service, root);
        owned.set(url, state);
      }
      await delay(300, undefined, { signal });
    }
    throw new Error('Server startup timed out after ' + timeout / 1000 + ' seconds at ' + url + '. Adjust Server startup timeout in the Inspector.');
  }
  return {
    signal,
    async start(node, timeout) {
      for (const service of needed(node)) await ensure(service, timeout);
    },
    async release(node) {
      for (const { url } of needed(node).reverse()) {
        remaining.set(url, remaining.get(url) - 1);
        if (!remaining.get(url)) {
          await stop(owned.get(url));
          owned.delete(url);
        }
      }
    },
    async close() {
      const results = await Promise.allSettled([...owned.values()].map(stop));
      const failed = results.find(result => result.status === 'rejected');
      if (failed) throw failed.reason;
    }
  };
}
