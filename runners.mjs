import {piImage} from './pi-image.mjs';
import {quotaReport,readQuota} from './quota.mjs';
import {runClaude} from './claude.mjs';
import {dockerPi} from './pi-docker.mjs';
import {localBridge,matchesBridge} from './mcp-trust.mjs';
import {validKey} from './engines.mjs';
import {cleanMarkdown} from './src/chat-format.js';
import {sentenceQueue} from './speech.mjs';
import {runAntigravity} from './antigravity.mjs';
import {sessionFor,piChat,codexChat} from './sessions.mjs';
import {createInterface} from 'node:readline';
import { recordingPath } from './recordings.mjs';
import { rename } from 'node:fs/promises';
import { workflowServices, stopLocalServer, useLocalServer } from './services.mjs';
import { request } from 'node:http';
import { spawn } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { openingWorkflow, supportsChoices, variables } from './src/workflow.js';
import { homedir } from 'node:os';
import { join, relative, resolve, isAbsolute, dirname, extname, basename } from 'node:path';
import { realpath, stat, readdir, readFile, copyFile, link, rm, writeFile, mkdir } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { selectRoute, routeName, quotaPorts, quotaValue, transferGraph, isControl, isGate, evaluateGate, loopRegions, loopArray, loopValue, loopPorts, asText, evaluateText, types, connectionError, groupPlan } from './src/workflow.js';

import { bashAvailable, bashEnabled, definitions, formatArgs, pathEnv } from './agents.mjs';
const maxText = 128 * 1024;

// Recovery is confined to import. Saving and executing still validate strictly.
export function prepareImport(raw) {
  if (!Array.isArray(raw?.nodes) || raw.nodes.length>200 || !Array.isArray(raw.edges) || raw.edges.length>1000)
    throw Error('Choose a Relay workflow JSON file.');
  const warnings=[];
  const base={name:'Preview',description:'',groups:[],edges:[]};
  const seen=new Set();
  const nodes=raw.nodes.map((node,i)=>{
    const duplicate=seen.has(node?.id);
    seen.add(node?.id);
    try {
      if (duplicate) throw Error('Duplicate node ID. Connections kept on the first node.');
      if (!node?.config || Array.isArray(node.config)) throw Error('Invalid settings.');
      const [checked]=validateProject({...base,nodes:[node]}).nodes;
      if (!Object.hasOwn(types,checked.type) || types[checked.type].problem)
        warnings.push((checked.name || checked.type)+' needs setup');
      return node;
    } catch (error) {
      const label=String(node?.name || node?.type || 'Node '+(i+1)).slice(0,80);
      warnings.push(label+' — '+error.message);
      return {id:!duplicate && typeof node?.id==='string' && /^[\w-]{1,80}$/.test(node.id)?node.id:crypto.randomUUID(),
        type:'invalid-import',name:label,isInput:false,
        x:Number.isFinite(node?.x)&&Math.abs(node.x)<=20000?node.x:i%5*300,
        y:Number.isFinite(node?.y)&&Math.abs(node.y)<=20000?node.y:Math.floor(i/5)*240,
        config:{original:node,error:error.message}};
    }
  });
  const graph=validateProject(transferGraph({...raw,nodes}),warnings);
  return {graph:validateProject(graph),warnings};
}

const validMissingInput=key=>typeof key==='string' && /^[a-zA-Z][\w-]{0,79}$/.test(key) && !(key in Object.prototype);

export function validateProject(project, importWarnings) {
  if (!project || typeof project.name !== 'string' || !project.name.trim() || project.name.length > 70 ||
      typeof project.description !== 'string' || project.description.length > 160 ||
      !Array.isArray(project.nodes) || project.nodes.length > 200 ||
      !Array.isArray(project.edges) || project.edges.length > 1000) throw new Error('Invalid project.');
  const ids = new Set();
  const nodes = project.nodes.map(node => {
    // Preserve connections when opening projects with retired voice profiles.
    const oldKokoro=node?.type==='kokoro' && !definitions.has('kokoro');
    const oldLessac=node?.type==='piper' && node.config?.model==='en_US-lessac-medium' &&
      !definitions.get('piper')?.voices?.[node.config.model];
    if (oldKokoro || oldLessac) {
      const spanish=oldKokoro && /^e[fm]_/.test(node.config?.model);
      const model=spanish?'es_ES-davefx-medium':/^b[fm]_/.test(node.config?.model)?'Freya':'Everly';
      node={...node,type:spanish?'piper':'phonon',name:node.name===(oldKokoro?'Kokoro':'Piper TTS')?'':node.name,
        config:{...node.config,model}};
    }
    if (node?.type === 'kitten-pico-es' && !definitions.has(node.type)) {
      node = {...node,type:'piper',name:node.name==='Kitten Pico · Spanish'?'':node.name,
        config:{...node.config,model:'es_ES-davefx-medium'}};
    }
    if (node?.type === 'instructions' && typeof node.config?.text === 'string') {
      // Preserve literal numbered placeholders in legacy instructions.
      const values = Object.fromEntries(variables(node.config.text).map(port=>[port,'$'+port]));
      node = {...node,type:'text',name:node.name==='System Instructions'?'':node.name,
        config:{text:node.config.text,values}};
    }
    if (node?.type === 'memory' && node.name === 'Memory') node = {...node,name:''};
    // Older projects stored numbered variables on a separate Prompt node.
    if (node?.type === 'prompt' && typeof node.config?.template === 'string') {
      node = { ...node, type: 'text', name: node.name === 'Prompt' ? 'Text input' : node.name,
        config: { text: node.config.template, values: node.config.values } };
    }
    if (!node || typeof node.id !== 'string' || !/^[\w-]{1,80}$/.test(node.id) || ids.has(node.id) ||
        (!Object.hasOwn(types, node.type) && !validKey(node.type)) || typeof node.name !== 'string' || node.name.length > 100 ||
        !Number.isFinite(node.x) || !Number.isFinite(node.y) || Math.abs(node.x) > 20000 || Math.abs(node.y) > 20000 ||
        !node.config || typeof node.config !== 'object') throw new Error('Invalid node.');
    ids.add(node.id);
    if (node.isInput !== undefined && typeof node.isInput !== 'boolean') {
      throw new Error('Node isInput must be true or false.');
    }
    if (!Object.hasOwn(types,node.type)) {
      if (Array.isArray(node.config)) throw Error('Invalid missing node settings.');
      const missingInputs=project.edges.filter(edge=>edge?.target===node.id).map(edge=>edge.input)
        .filter(key=>!Array.isArray(importWarnings) || validMissingInput(key));
      if (missingInputs.some(key=>!validMissingInput(key)))
        throw Error('Invalid missing node input.');
      const {id,type,name,x,y,config,isInput=false}=node;
      const placeholder={id,type,name,x,y,config,isInput};
      Object.defineProperty(placeholder,'missingInputs',{value:missingInputs});
      return placeholder;
    }
    const config = {};
    for (const [key, fallback] of Object.entries(types[node.type].defaults)) {
      const value = node.config[key] ?? fallback;
      if (key==='inputCount' && node.type==='join') {
        if (!Number.isInteger(value) || value<2 || value>99) throw Error('Join text requires 2–99 inputs.');
        config.inputCount=value;
      } else if (['reuseSession','sharedPiMemory','isolatedPi','driveRead','cadcraftAccess','blenderAccess','commands','urlAccess','mcpAccess','internetAccess','browserAutomation'].includes(key)) config[key] = value === true;
      else if (key==='routes' && node.type==='ifElse') {
        config.routes=responseList(value);
        if(config.routes.length<2) throw Error('If / Else needs If and Else outputs.');
      }
      else if (key === 'fields') config.fields = Array.isArray(value) && !value.length ? [] : responseList(value);
      else if (key === 'responses') config.responses = responseList(value);
      else if (key === 'timeoutSeconds' || key === 'startupTimeoutSeconds') {
        if (value === '') continue;
        if (!['number', 'string'].includes(typeof value) || !/^\d{1,5}$/.test(value) || Number(value) > 86400) {
          throw new Error('Timeout must be 0–86400 whole seconds.');
        }
        config[key] = String(Number(value));
      } else if (key === 'values') {
        if (typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid prompt variables.');
        config.values = {};
        for (const [port, text] of Object.entries(value)) {
          if (!/^input_(?:0[1-9]|[1-9]\d)$/.test(port) || typeof text !== 'string' || text.length > maxText) throw new Error('Invalid prompt variable.');
          config.values[port] = text;
        }
      } else {
        if (typeof value !== 'string' || value.length > maxText) throw new Error('Invalid node setting.');
        if (key==='effort' && !['','none','low','medium','high','xhigh','max'].includes(value)) throw Error('Invalid reasoning effort.');
        if (key==='sandbox' && !['read-only','workspace-write'].includes(value)) throw Error('Invalid workspace access.');
        if (key === 'webSearch' && !['disabled','cached','live'].includes(value)) throw Error('Invalid Codex web search mode.');
        if (key === 'outputType' && !['text', 'json', 'file', 'image'].includes(value)) throw new Error('Invalid Codex output type.');
        config[key] = value;
      }
    }
    // A machine-wide Docker requirement takes precedence over legacy host permissions.
    if (types[node.type].driver==='strata' && types[node.type].piDocker && config.mode==='pi') {
      config.isolatedPi=true;
      config.sharedPiMemory=false;
    }
    if (supportsChoices(node.type) && node.config.outputType === 'json') config.outputType = 'json';
    if (supportsChoices(node.type) && node.config.responses !== undefined) {
      config.responses = responseList(node.config.responses);
      config.structured = node.config.structured === true;
    }
    return { id: node.id, type: node.type, name: node.name, isInput: node.isInput ?? false, x: node.x, y: node.y, config };
  });
  const clean = { name: project.name, description: project.description, nodes, edges: [], groups: [] };
  const groupIds = new Set();
  const members = new Set();
  const groups = project.groups ?? [];
  if (!Array.isArray(groups)) throw new Error('Invalid sub-workflows.');
  for (const group of groups) {
    if (!group || typeof group.id !== 'string' || !/^[\w-]{1,80}$/.test(group.id) || groupIds.has(group.id) || ids.has(group.id) ||
        typeof group.name !== 'string' || !group.name.trim() || group.name.length > 70 ||
        !Array.isArray(group.nodeIds) || !group.nodeIds.length) throw new Error('Invalid sub-workflow.');
    groupIds.add(group.id);
    for (const id of group.nodeIds) {
      if (!ids.has(id) || members.has(id)) throw new Error('Invalid sub-workflow membership.');
      members.add(id);
    }
    clean.groups.push({ id: group.id, name: group.name, nodeIds: group.nodeIds });
  }
  const byId = new Map(nodes.map(node => [node.id, node]));
  const edgeIds = new Set();
  for (const edge of project.edges) {
    try {
      if (!edge || typeof edge.id !== 'string' || !/^[\w-]{1,80}$/.test(edge.id) || edgeIds.has(edge.id) ||
          typeof edge.input !== 'string' || connectionError(clean, edge.source, edge.target, edge.input, edge.output)) throw new Error('Invalid connection.');
      edgeIds.add(edge.id);
      const source = byId.get(edge.source);
      const wire = { id: edge.id, source: edge.source, target: edge.target, input: edge.input };
      if(source?.type==='quota') {
        if(!Number.isInteger(edge.output) || !quotaPorts[edge.output]) throw Error('Invalid quota output.');
        wire.output=edge.output;
      }
      if (['branch','foreach','ifElse'].includes(source?.type)) {
        const ports = source.type==='ifElse'?source.config.routes:source.type === 'foreach' ? loopPorts(source) : source.config.responses;
        if (!Number.isInteger(edge.output) || edge.output < 0 || edge.output >= ports.length) throw new Error('Invalid branch output.');
        wire.output = edge.output;
      }
      clean.edges.push(wire);
    } catch(error) {
      if (!Array.isArray(importWarnings)) throw error;
      importWarnings.push('Skipped connection '+(edge?.source ?? '?')+' → '+(edge?.target ?? '?')+' ('+(edge?.input ?? '?')+')');
    }
  }
  return clean;
}

function responseList(values) {
  if (!Array.isArray(values) || !values.length || values.length > 100 ||
      values.some(v => typeof v !== 'string' || v.length > 200 || /[\x00-\x1f]/.test(v))) {
    throw new Error('Invalid response list.');
  }
  return [...values];
}

function allowedResponses(config) {
  const values = config.responses.map(v => v.trim());
  if (values.includes('') || new Set(values).size !== values.length) throw new Error('Enter unique, non-empty responses.');
  return values;
}

function localPath(root, path) {
  if (path === '~' || path.startsWith('~/')) return resolve(homedir(), path.slice(2));
  return resolve(root, path);
}

export async function listDirectory(root, location) {
  const path = await realpath(localPath(root, location));
  const entries = (await readdir(path, { withFileTypes: true }))
    .filter(entry => !entry.name.startsWith('.') && (entry.isDirectory() || entry.isFile()))
    .sort((left, right) => Number(right.isDirectory()) - Number(left.isDirectory()) || left.name.localeCompare(right.name))
    .map(entry => ({ name: entry.name, kind: entry.isDirectory() ? 'folder' : 'file', path: join(path, entry.name) }));
  return { path, parent: dirname(path), entries };
}

export async function selectPath(root, location, kind) {
  if (typeof location !== 'string' || !location.trim()) throw new Error('Choose a local ' + kind + '.');
  const path = await realpath(localPath(root, location));
  const info = await stat(path);
  if (kind === 'folder' ? !info.isDirectory() : !info.isFile()) throw new Error('Choose a local ' + kind + '.');
  const projectPath = relative(root, path);
  const inside = projectPath !== '..' && !projectPath.startsWith('../') && !isAbsolute(projectPath);
  return { path, projectPath: inside ? projectPath || '.' : path, info };
}

function runProcess(command, args, { cwd, stdin, timeout = 600000, signal, env = pathEnv, fullOutput = false, onLine } = {}) {
  return new Promise((resolvePromise, reject) => {
    const deadline = taskSignal(signal, timeout);
    const child = spawn(command, args, { cwd, env, signal: deadline, stdio: ['pipe', 'pipe', 'pipe'], killSignal: 'SIGKILL' });
    let stdout = '';
    let stderr = '';
    if (onLine) createInterface({input:child.stdout}).on('line',line=>{
      try { onLine(line); } catch(error) { child.kill(); reject(error); }
    });
    else child.stdout.setEncoding('utf8').on('data', chunk => { stdout = fullOutput ? stdout + chunk : (stdout + chunk).slice(-maxText); });
    child.stderr.setEncoding('utf8').on('data', chunk => { stderr = (stderr + chunk).slice(-8000); });
    child.on('error', error => reject(deadline.reason ?? new Error(error.code === 'ENOENT' ? command + ' was not found on PATH.' : error.message)));
    child.stdin.on('error', () => {});
    child.stdin.end(stdin);
    child.on('close', (code, signal) => {
      if (code === 0) resolvePromise(stdout.trim());
      else if (deadline.aborted) reject(deadline.reason);
      else reject(new Error(stderr.trim() || stdout.trim() || command + ' exited with ' + (signal || code) + '.'));
    });
  });
}

// The script is project configuration. Never interpolate upstream data into it.
async function runBash(config,stdin,cwd,signal) {
  if (!bashAvailable()) throw Error('Bash is unavailable on this computer.');
  if (!bashEnabled()) throw Error('Bash execution is disabled. Review Settings → Bash execution before running scripts.');
  const script=config.script;
  if (!script.trim()) throw new Error('Enter a Bash script in the Inspector.');
  if (script.includes('\0') || Buffer.byteLength(script)>=131072) throw new Error('Bash script must be under 128 KiB without NUL characters.');
  const seconds=Number(config.timeoutSeconds || types.bash.timeoutSeconds);
  const deadline=taskSignal(signal,seconds*1000);
  deadline.throwIfAborted();
  const env={...pathEnv};
  delete env.BASH_ENV;
  const child=spawn('/bin/bash',['--noprofile','--norc','-o','pipefail','-c',script,'relay'],{
    cwd,env,detached:true,stdio:['pipe','pipe','pipe']
  });
  const chunks=[];
  let size=0,stderr='',failure;
  // Stop pipelines and ordinary background children as a group.
  function stop() {
    if (!child.pid) return;
    try { process.kill(-child.pid,'SIGKILL'); }
    catch (error) { if (error.code!=='ESRCH') failure ??= error; }
  }
  deadline.addEventListener('abort',stop,{once:true});
  try {
    const done=new Promise((resolve,reject)=>{
      child.once('error',reject);
      child.once('close',(code,reason)=>resolve({code,reason}));
    });
    child.stdout.on('data',bytes=>{
      size+=bytes.length;
      if (size>1024*1024) {
        failure ??= new Error('Bash stdout exceeds 1 MiB. Reduce the output or write it to a file.');
        stop();
      } else chunks.push(bytes);
    });
    child.stderr.setEncoding('utf8').on('data',s=>{stderr=(stderr+s).slice(-8000);});
    child.stdin.on('error',error=>{if(error.code!=='EPIPE') failure ??= error;});
    child.stdin.end(stdin);
    const {code,reason}=await done;
    signal.throwIfAborted();
    if (deadline.aborted) throw new Error('Bash timed out after '+seconds+' seconds.');
    if (failure) throw failure;
    if (code!==0) throw new Error('Bash exited with '+(reason || 'code '+code)+(stderr.trim()?' · '+stderr.trim():''));
    return Buffer.concat(chunks).toString('utf8');
  } finally {
    deadline.removeEventListener('abort',stop);
  }
}

function requirePrompt(input) {
  const prompt = asText(input.prompt);
  if (!prompt.trim()) throw new Error('Connect a non-empty prompt to this node.');
  return prompt;
}

function withContext(prompt, context) {
  if (context == null || context.kind === 'folder') return prompt;
  if (context.kind === 'file') return prompt + '\n\nLocal file: ' + context.path;
  return prompt + '\n\nContext:\n' + asText(context);
}

// Check Codex's effective server definition in the selected workspace before
// applying an approval override. Never grant blanket approvals to RPC requests.
export async function mcpOverrides(agent,cwd,signal,browserAutomation=false) {
  const options=[];
  const browsers=agent.browserServers || [];
  if (browserAutomation && !browsers.length)
    throw Error('Browser automation requires a trusted browser MCP. Review Manage Nodes → MCP trust or turn it off.');
  for (const [name,expected] of Object.entries(agent.trustedMcpServers ?? {})) {
    const raw=await runProcess(agent.command,['mcp','get',name,'--json'],{cwd,signal,timeout:10000});
    const {enabled,transport:t}=JSON.parse(raw);
    if (browsers.includes(name)) {
      if (!browserAutomation) {
        options.push('-c','mcp_servers.'+name+'.enabled=false');
        continue;
      }
      if (!enabled) throw Error('Browser MCP '+name+' is disabled in Codex.');
    }
    if (!enabled) continue;
    if (!matchesBridge(localBridge({enabled,transport:t}),expected)) {
      throw new Error('The MCP launch settings for '+name+' changed. Review or revoke it in Node Manager → MCP trust.');
    }
    const key='mcp_servers.'+name;
    if (expected.runtimeDirectory) options.push('-c',key+'.env.XDG_RUNTIME_DIR='+JSON.stringify(expected.runtimeDirectory));
    options.push('-c',key+'.command='+JSON.stringify(expected.command),
      '-c',key+'.args='+JSON.stringify(expected.args),
      '-c',key+'.default_tools_approval_mode="approve"');
  }
  return options;
}

async function runWorkspaceAgent(agent, config, input, root, services) {
  const agy=agent.driver==='antigravity';
  const claude=agent.driver==='claude';
  const label=claude?'Claude Code':agy?'Antigravity':'Codex';
  let prompt = withContext(requirePrompt(input), input.context);
  const contextFolder = input.context?.kind === 'folder' ? input.context.path : undefined;
  const writable = input.writeFolder;
  if (writable && writable.kind !== 'folder') throw new Error('Connect a Folder node to Write folder.');
  // Use the chosen folder as the workspace so an unrelated project or context
  // directory doesn't also get workspace-write through the working directory.
  const cwd = writable?.path ?? contextFolder ?? root;
  const sandbox = writable || config.sandbox === 'workspace-write' ? 'workspace-write' : 'read-only';
  if (writable) {
    if (contextFolder && contextFolder !== cwd) prompt += '\n\nReference folder: ' + contextFolder;
    prompt += '\n\nWritable working folder: ' + cwd + '\nSave any requested output files here.';
  }
  const mode = config.outputType || 'text';
  if (mode === 'file' || mode === 'image') {
    if (sandbox === 'read-only') throw new Error('Connect a Folder to Write folder or enable Workspace write for '+label+' file and image outputs.');
    const artifact = mode === 'image' ? 'image (PNG, JPEG, GIF or WebP under 20 MB)' : 'file';
    prompt += '\n\nRelay output instructions: Create one final ' + artifact +
      ' inside the writable working directory. Use a fresh filename unless explicitly asked to overwrite.' +
      ' On success reply ONLY with its absolute path on one line, without Markdown. On failure describe the error.';
  }
  if(agy || claude){
    const schema=config.structured ? {type:'object',additionalProperties:false,required:['answer'],
      properties:{answer:{type:'string',enum:allowedResponses(config)}}} : undefined;
    const value=await (claude?runClaude:runAntigravity)(runProcess,agent,config,input,{cwd,prompt,writable:sandbox==='workspace-write',signal:services.signal,schema});
    return agentOutput(value,mode,cwd,label);
  }
  const overrides=await mcpOverrides(agent,cwd,services.signal,config.browserAutomation);
  overrides.push('-c','web_search='+JSON.stringify(config.webSearch ?? 'cached'));
  // A named profile can enable networking without granting workspace writes.
  // Codex rejects combining a named profile with an explicit sandbox mode.
  const networkRead=sandbox==='read-only' && config.internetAccess;
  if (networkRead) {
    const key='relay_'+crypto.randomUUID().replaceAll('-','');
    overrides.push('-c','default_permissions='+JSON.stringify(key),
      '-c','permissions.'+key+'.extends=":read-only"',
      '-c','permissions.'+key+'.network.enabled=true');
  } else if (sandbox==='workspace-write') {
    overrides.push('-c','sandbox_workspace_write.network_access='+String(config.internetAccess===true));
  }
  const args = ['exec', ...overrides, '--skip-git-repo-check', ...(networkRead?[]:['--sandbox', sandbox]), '--color', 'never'];
  if (input.system && !input.session) args.push('-c','developer_instructions='+JSON.stringify(input.system));
  const model = config.model.trim() || agent.model;
  if (model) args.push('--model=' + model);
  const native = input.session && (()=>codexChat(agent.command,{
    cwd,sandbox:networkRead?undefined:sandbox,model,prompt,overrides,system:input.system,signal:taskSignal(services.signal,agent.timeout),
    session:input.session,notify:input.notify,
    schema:config.structured ? {type:'object',additionalProperties:false,required:['answer'],
      properties:{answer:{type:'string',enum:allowedResponses(config)}}} : undefined
  }));
  if (config.structured) {
    if (native) return JSON.parse(await native()).answer;
    const dir = await mkdtemp(join(tmpdir(), 'relay-schema-'));
    try {
      const file = join(dir, 'response.json');
      await writeFile(file, JSON.stringify({
        type: 'object', additionalProperties: false, required: ['answer'],
        properties: { answer: { type: 'string', enum: allowedResponses(config) } },
      }));
      const json = await runProcess(agent.command, [...args, '--output-schema', file, '-'],
        { cwd, stdin: prompt, timeout: agent.timeout, signal: services.signal });
      return JSON.parse(json).answer;
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
  const reply = native ? await native() : await runProcess(agent.command, [...args, '-'], { cwd, stdin: prompt, timeout: agent.timeout, signal: services.signal });
  return agentOutput(reply,mode,cwd,label);
}

async function agentOutput(reply,mode,cwd,label) {
  if (mode === 'text' || mode === 'json') return reply;
  if (!isAbsolute(reply) || /[\r\n]/.test(reply)) {
    throw new Error(label+' did not return a single absolute output path. ' + reply.slice(0, 500));
  }
  const { path, projectPath, info } = await selectPath(await realpath(cwd), reply, 'file');
  if (isAbsolute(projectPath)) throw new Error(label+' output must be inside the writable folder.');
  if (!info.size) throw new Error(label+' returned an empty file.');
  if (mode === 'file') return { kind: 'file', path };
  if (info.size > 20 * 1024 * 1024) throw new Error('Image exceeds the 20 MB preview limit.');
  const mediaType = imageType(await readFile(path));
  if (!mediaType) throw new Error(label+' output must be a PNG, JPEG, GIF or WebP image.');
  return { kind: 'file', path, mediaType };
}

export async function readWave(root, location) {
  const {path,info} = await selectPath(root,location,'file');
  if (info.size > 64*1024*1024) throw new Error('WAV exceeds the 64 MB playback limit.');
  const bytes = await readFile(path);
  if (bytes.length <= 44 || bytes.toString('ascii',0,4)!=='RIFF' || bytes.toString('ascii',8,12)!=='WAVE') {
    throw new Error('Connect a WAV file to Play Audio.');
  }
  return {bytes,path};
}

async function runSpeech(agent,config,input,root,services,node,workflow) {
  const model = agent.voices[config.model || agent.model];
  if (!model) throw new Error('Select an installed voice.');
  const text = requirePrompt(input).replace(/\s+/g,' ').trim();
  const path = join(root,recordingPath(workflow,node.id,'wav'));
  const assembled = await input.speechQueue?.finish(requirePrompt(input));
  await mkdir(dirname(path),{recursive:true,mode:0o700});
  const temp = await mkdtemp(join(dirname(path),'speech-'));
  try {
    const output = join(temp,'speech.wav');
    if (assembled) await writeFile(output,assembled,{mode:0o600});
    else await runProcess(agent.command,formatArgs(agent,{model,output}),{
      stdin:text+'\n',cwd:root,timeout:agent.timeout,signal:services.signal
    });
    const {bytes} = await readWave(root,output);
    if (input.chunk) return bytes;
    await rename(output,path);
    return {kind:'file',mediaType:'audio/wav',path};
  } finally {
    await rm(temp,{recursive:true,force:true});
  }
}

async function runAudioCli(agent, config, input, root, services) {
  if (!input.audio) throw new Error('Connect a File in File path mode to Audio.');
  const {path: audio,info} = await selectPath(root, asText(input.audio), 'file');
  if (!info.size) return '';
  const language = config.language.trim().toLowerCase();
  const {task, format} = config;
  if (language && !/^[a-z]{2,3}$/.test(language)) throw new Error('Enter a language code such as es or en.');
  if (!['transcribe','translate'].includes(task) || !['text','srt'].includes(format)) throw new Error('Invalid transcription settings.');
  if (agent.transcribeOnly && (task!=='transcribe' || format!=='text')) throw Error('This model only supports plain text transcription.');
  const args = formatArgs(agent, {model:agent.model, audio, language, task, format});
  return runProcess(agent.command, args, {cwd:root, timeout:agent.timeout, signal:services.signal, fullOutput:true});
}

async function runTextCli(agent, config, input, root, services) {
  const model = config.model.trim() || agent.model;
  if (model.startsWith('-')) throw new Error('Choose a model name without a leading dash.');
  const args = formatArgs(agent, { model });
  if (agent.modelFlag && model) args.push(agent.modelFlag,model);
  const text = withContext(requirePrompt(input), input.context);
  const stdin = input.system ? 'System instructions:\n'+input.system+'\n\nPrompt:\n'+text : text;
  const cwd = input.context?.kind === 'folder' ? input.context.path : root;
  return runProcess(agent.command, args, { cwd, stdin, timeout: agent.timeout, signal: services.signal });
}

function taskSignal(signal, timeout) {
  return timeout ? AbortSignal.any([signal, AbortSignal.timeout(timeout)]) : signal;
}

// Consume SSE incrementally. Never forward reasoning or tool-call deltas as replies.
async function readCompletion(response, url, notify) {
  response.setEncoding('utf8');
  const streaming = response.statusCode === 200 && response.headers['content-type']?.includes('text/event-stream');
  let buffer = '', text = '', finished = false, thinking = false;
  function consume(line) {
    if (!line.startsWith('data:')) return;
    const data = line.slice(5).trim();
    if (data === '[DONE]') { finished = true; return; }
    if (!data) return;
    const result = JSON.parse(data);
    if (result.error) throw new Error(result.error.message || 'Strata stream failed.');
    const choice = result.choices?.[0];
    const delta = choice?.delta;
    if (delta?.reasoning_content && !thinking) {
      thinking = true;
      notify?.({thinking:true});
    }
    if (typeof delta?.content === 'string' && delta.content) {
      text += delta.content;
      notify?.({delta:delta.content});
    }
    if (choice?.finish_reason) finished = true;
    if (result.timings) notify?.({timings:result.timings});
  }
  for await (const chunk of response) {
    buffer += chunk;
    if (!streaming) continue;
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) consume(line);
  }
  if (streaming) {
    consume(buffer);
    if (!finished) throw new Error('Strata disconnected before completing the reply.');
    if (!text) throw new Error('Strata returned no answer.');
    return text;
  }
  const result = JSON.parse(buffer);
  const content = result.choices?.[0]?.message?.content;
  if (response.statusCode !== 200 || typeof content !== 'string') {
    throw new Error(result.error?.message || 'No text returned from ' + url);
  }
  if (result.timings) notify?.({timings:result.timings});
  return content;
}

// Respect the configured deadline even for long generations.
export function chatCompletion(url, payload, signal, notify) {
  return new Promise((resolve, reject) => {
    const req = request(url + '/v1/chat/completions', {
      method:'POST', headers:{'Content-Type':'application/json'}, signal, agent:false, timeout:0
    }, response => readCompletion(response,url,notify).then(resolve,reject));
    req.on('error', reject);
    req.end(JSON.stringify(payload));
  });
}

export function imageType(bytes) {
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'image/png';
  if (bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return 'image/jpeg';
  if (['GIF87a', 'GIF89a'].includes(bytes.toString('ascii', 0, 6))) return 'image/gif';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
}

// Only propagate paths originating from wired files or generated images.
// Never open a path merely because it appears in arbitrary prompt text.
function imagePaths(node, output, upstream = []) {
  if (node.type === 'stopStrata') return upstream;
  if (node.type === 'file' && node.config.mode !== 'text' && /\.(png|jpe?g|gif|webp)$/i.test(output)) return [output];
  if (output?.kind === 'file' && /\.(png|jpe?g|gif|webp)$/i.test(output.path)) return [output.path];
  if (['text', 'combine', 'join'].includes(node.type)) return upstream.filter(path => output.includes(path));
  return [];
}

async function runStrata(agent, config, input, root, services, node) {
  return useLocalServer(agent.launchers[config.launcher]?.url,()=>requestStrata(agent,config,input,root,services,node));
}
async function requestStrata(agent, config, input, root, services, node) {
  const prompt = withContext(requirePrompt(input), input.context);
  const folder = input.context?.kind === 'folder' ? input.context.path : undefined;
  if (!Object.hasOwn(agent.launchers, config.launcher)) throw new Error('Choose an installed launcher.');
  const launcher = agent.launchers[config.launcher];
  const { provider, url } = launcher;
  const selected = config.model.trim() || agent.model || launcher.model;
  const model = selected.startsWith(provider + '/') ? selected.slice(provider.length + 1) : selected;
  if (!['direct', 'pi'].includes(config.mode)) throw new Error('Choose a Strata mode.');
  if (!model || model.startsWith('-')) throw new Error('Invalid model name.');
  const images = [];
  let total = 0;
  for (const path of input.images) {
    if (!launcher.vision) throw new Error('Choose a model with vision enabled for connected images.');
    const file = await selectPath(root, path, 'file');
    total += file.info.size;
    if (total > 20 * 1024 * 1024) throw new Error('Connected images exceed 20 MB.');
    const bytes = await readFile(file.path);
    const mime = imageType(bytes);
    if (!mime) throw new Error('Invalid image file: ' + path);
    images.push({ path: file.path, mime, bytes });
  }
  if(config.mode==='pi' && agent.piDocker) {
    const state=await piImage.check();
    services.signal.throwIfAborted();
    if(state.status!=='ready') throw Error(state.message);
  }
  await services.start(node, agent.startupTimeout);
  if (config.mode === 'pi') {
    if (agent.piDocker || config.isolatedPi || input.writeFolder || config.driveRead) {
      if (!agent.piDocker) throw Error('Configure Pi Docker isolation for this launcher.');
      return dockerPi(agent,config,input,prompt,images,provider,model,url,services.signal);
    }
    const encoder = agent.piServices.find(service => service.id === 'encoder')?.url ?? 'http://127.0.0.1:8081';
    const embedder = agent.piServices.find(service => service.id === 'embedder')?.url ?? 'http://127.0.0.1:8082';
    const args = ['--provider', provider, '--model', model,...images.map(image => '@' + image.path)];
    if (input.system) args.push('--append-system-prompt','Relay instructions:\n'+input.system);
    const options = {
      cwd: folder || root, stdin: prompt, timeout: agent.timeout, signal: services.signal,
      env: { ...pathEnv, ENVIRONMENT_AGENT: 'local', PI_CODING_AGENT: '1',
        ...(agent.piDir ? {PI_CODING_AGENT_DIR:agent.piDir,PI_OFFLINE:'1'} : {}),
        PATH: join(homedir(), '.local/share/strata-local/bin') + (process.platform==='win32'?';':':') + pathEnv.PATH,
        SERVER_PORT: new URL(url).port, LLAMA_SERVER_URL: encoder, EMBED_URL: embedder,
        PI_SUMMARY_MODEL: pathEnv.PI_SUMMARY_MODEL || 'llama-server=' + encoder + '/qwen35-9b' }
    };
    if (input.session) return piChat(runProcess,agent.pi,args,options,input.session,input.notify,config.sharedPiMemory);
    return runProcess(agent.pi,['--print','--no-session',...args],options);
  }
  const text = folder ? prompt + '\n\nWorking folder: ' + folder : prompt;
  const content = images.length ? [{ type: 'text', text }, ...images.map(({ mime, bytes }) => ({
    type: 'image_url', image_url: { url: 'data:' + mime + ';base64,' + bytes.toString('base64') }
  }))] : text;
  const signal = taskSignal(services.signal, agent.timeout);
  try {
    const constraints = config.outputType === 'json' ? {
      response_format: { type: 'json_object' }, chat_template_kwargs: { enable_thinking: false },
    } : config.structured ? {
      grammar: 'root ::= ' + allowedResponses(config).map(v => JSON.stringify(v)).join(' | '),
      chat_template_kwargs: { enable_thinking: false }, temperature: 0,
    } : {};
    return await chatCompletion(url, {
      model, ...constraints,
      ...(input.history ? {cache_prompt:true, id_slot:0} : {}),
      messages:[...(input.system ? [{role:'system',content:input.system}] : []),
        ...(input.history ?? []), {role:'user', content}],
      stream:Boolean(input.notify)
    }, signal, input.notify);
  } catch (error) {
    throw signal.reason ?? error;
  }
}

async function mossRequest(agent, path, options) {
  const response = await fetch(agent.url + path, { signal: AbortSignal.timeout(20000), ...options, redirect: 'error' });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'MOSS returned HTTP ' + response.status + '.');
  return data;
}

function boundedInteger(value, minimum, maximum, label) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < minimum || number > maximum) {
    throw new Error(label + ' must be an integer from ' + minimum + ' to ' + maximum + '.');
  }
  return number;
}

function imageSettings(config, input) {
  const job = {
    prompt: requirePrompt(input),
    width: boundedInteger(asText(input.width ?? config.width), 256, 1536, 'Width'),
    height: boundedInteger(asText(input.height ?? config.height), 256, 1536, 'Height'),
  };
  const seed = asText(input.seed ?? config.seed).trim();
  if (seed) job.seed = boundedInteger(seed, 0, 2147483647, 'Seed');

  if (job.width % 16 || job.height % 16 || job.width * job.height > 1024 ** 2) {
    throw new Error('Dimensions must be multiples of 16, with at most 1,048,576 pixels.');
  }
  return job;
}

async function runImageCli(agent, config, input, root, services) {
  const { prompt, width, height, seed = randomInt(2 ** 31) } = imageSettings(config, input);
  if (Buffer.byteLength(prompt) > 32768 || prompt.includes('\0')) {
    throw new Error(agent.name + ' requires a text prompt of at most 32,768 UTF-8 bytes without null characters.');
  }
  const cwd = join(root, '.relay', 'images');
  await mkdir(cwd, { recursive: true });
  const filename = agent.id + '-' + crypto.randomUUID() + '.png';
  const path = join(cwd, filename);
  const args = formatArgs(agent, { model: agent.model, width, height, seed, output: path, prompt });
  const stdin = agent.args.some(arg => arg.includes('{prompt}')) ? undefined : prompt;
  try {
    await runProcess(agent.command, args, { cwd, stdin, timeout: agent.timeout, signal: services.signal });
    const png = await readFile(path);
    if (png.length < 24 || !png.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ||
        png.readUInt32BE(16) !== width || png.readUInt32BE(20) !== height) {
      throw new Error(agent.name + ' did not produce a PNG at the requested size.');
    }
    return { kind: 'file', path, mediaType: 'image/png', model: agent.name, width, height, seed };
  } catch (error) {
    await rm(path, { force: true });
    throw error;
  }
}

async function runMoss(agent, config, input, root, services, node) {
  const job = { ...imageSettings(config, input), preset: agent.preset };
  await services.start(node, agent.startupTimeout);
  const headers = { 'Content-Type': 'application/json' };
  let status = await mossRequest(agent, '/jobs', { method: 'POST', headers, body: JSON.stringify(job) });
  if (typeof status.id !== 'string' || !/^[\w-]+$/.test(status.id)) throw new Error('MOSS returned an invalid job ID.');
  const jobPath = '/jobs/' + status.id;
  const signal = taskSignal(services.signal, agent.timeout);
  try {
    while (true) {
      if (status.status === 'complete') {
        if (typeof status.path !== 'string' || !status.path) throw new Error('MOSS completed without returning an image path.');
        return { kind: 'file', path: status.path, mediaType: 'image/png', model: agent.name, seed: status.parameters?.seed };
      }
      if (status.status === 'failed' || status.status === 'cancelled') throw new Error(status.error || 'The MOSS job ' + status.status + '.');
      await delay(1200, undefined, { signal });
      status = await mossRequest(agent, jobPath, { signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]) });
    }
  } catch (error) {
    throw signal.reason ?? error;
  } finally {
    if (!['complete', 'failed', 'cancelled'].includes(status.status)) {
      await mossRequest(agent, jobPath + '/cancel', { method: 'POST', headers, body: '{}' }).catch(() => {});
    }
  }
}

async function saveResult(config, input, root) {
  if (!Object.hasOwn(input, 'value')) throw new Error('Connect a result to save.');
  const value = input.value;
  const target = asText(input.folder ?? config.path);
  const folder = await selectPath(root, target, 'folder');
  const filename = config.filename.trim();
  if (!filename || filename === '.' || filename === '..' || /[\\/\x00-\x1f]/.test(filename) || Buffer.byteLength(filename) > 200) {
    throw new Error('Enter a filename without a directory path (up to 200 bytes).');
  }
  const source = value?.kind === 'file' ? await selectPath(root, value.path, 'file') : undefined;
  const suppliedExtension = extname(filename);
  const extension = suppliedExtension || (source ? extname(source.path) : typeof value === 'string' ? '.txt' : '.json');
  const stem = basename(filename, suppliedExtension);
  const temporary = join(folder.path, '.relay-save-' + crypto.randomUUID());
  try {
    if (source) await copyFile(source.path, temporary);
    else if (value?.kind === 'json') await writeFile(temporary, JSON.stringify(value.value, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    else await writeFile(temporary, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
    for (let attempt = 1; attempt <= 100; attempt++) {
      const suffix = attempt === 1 ? '' : ' (' + attempt + ')';
      const path = join(folder.path, stem + suffix + extension);
      try {
        await link(temporary, path);
        return { kind: 'file', path, ...(source && value.mediaType ? { mediaType: value.mediaType } : {}) };
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
      }
    }
    throw new Error('Choose a different filename. This name has 100 existing versions.');
  } finally {
    await rm(temporary, { force: true });
  }
}

export function chatHistory(history, limit, system) {
  if (!Number.isInteger(+limit) || +limit < 0 || +limit > 100) throw new Error('Memory must contain 0 to 100 messages.');
  const messages = system ? [{role:'system',content:system}] : [];
  if (+limit) {
    const recent = history.slice(-Number(limit));
    while (recent.length && recent[0].role !== 'user') recent.shift();
    for (const {role,content} of recent) {
      if (!['user','assistant'].includes(role) || typeof content !== 'string') throw new Error('Invalid conversation history.');
      messages.push({role,content});
    }
  }
  return messages;
}

async function evaluate(node, input, root, services, chat, workflow, graph) {
  if (!Object.hasOwn(types,node.type)) throw Error('Missing node '+node.type+'. Configure or replace it in Node Manager.');
  const profile = definitions.get(node.type);
  if(profile?.driver==='strata' && node.config.mode==='pi' && (profile.piDocker||node.config.isolatedPi)){
    const wire=graph.edges.find(e=>e.target===node.id && e.input===(input.writeFolder?'writeFolder':'context'));
    if(input.writeFolder || input.context?.kind==='folder'){
      if(!wire || graph.nodes.find(n=>n.id===wire.source)?.type!=='folder' || graph.edges.some(e=>e.target===wire.source))
        throw Error('Use a directly configured Folder for isolated Pi.');
    }
  }
  if (profile) {
    if (supportsChoices(node.type)) {
      const inherited = input.history?.find(m=>m.role==='system')?.content;
      input.system = asText(input.system).trim() || inherited;
      if (inherited) input.history = input.history.filter(m=>m.role!=='system');
    }
    if (input.conversation && (['codex','antigravity','claude'].includes(profile.driver) || (profile.driver==='strata' && node.config.mode==='pi'))) {
      input.session = node.config.reuseSession ? await sessionFor(root,input.conversation,[
        node.id,node.type,profile.driver,node.config.launcher,node.config.model || profile.model,
        input.context?.kind==='folder' ? input.context.path : '',input.writeFolder?.path,node.config.sandbox,input.system,
        ...(profile.driver==='strata' ? ['pi-v3',profile.piDocker,node.config.driveRead,node.config.internetAccess,node.config.commands,node.config.cadcraftAccess,node.config.blenderAccess] : []),
        ...(profile.driver==='claude' ? [node.config.webSearch,definitions.get('codex')?.trustedMcpServers,definitions.get('codex')?.browserServers] : []),
        ...(['antigravity','claude'].includes(profile.driver) ? [profile.command,node.config.commands,node.config.urlAccess,node.config.mcpAccess,node.config.browserAutomation,node.config.effort] : []),
        ...(profile.driver==='codex' && (node.config.internetAccess || node.config.browserAutomation || node.config.webSearch!=='cached')
          ? [node.config.webSearch,node.config.internetAccess,node.config.browserAutomation,profile.browserServers] : [])
      ]) : {ephemeral:true};
      if (input.session.id) input.history = undefined;
    }
    if (input.history?.length && !(profile.driver === 'strata' && node.config.mode === 'direct')) {
      input.prompt = input.history.map(m => m.role + ': ' + m.content).concat('user: ' + asText(input.prompt)).join('\n\n');
    }
    const agent = { ...profile };
    if(profile.driver==='claude') {
      const local=definitions.get('codex');
      agent.trustedMcpServers=local?.trustedMcpServers;
      agent.browserServers=local?.browserServers;
    }
    for (const key of ['timeout', 'startupTimeout']) {
      const seconds = node.config[key + 'Seconds'];
      if (seconds != null && seconds !== '') agent[key] = Number(seconds) * 1000;
    }
    const type = types[node.type];
    if (!agent.enabled || (type.problem && agent.driver !== 'moss')) {
      throw new Error(type.problem + ' Check ' + type.source + ' and restart Relay.');
    }
    const run = { 'tts-cli':runSpeech, 'audio-cli': runAudioCli, codex: runWorkspaceAgent, antigravity: runWorkspaceAgent, claude: runWorkspaceAgent, strata: runStrata, moss: runMoss, 'text-cli': runTextCli, 'image-cli': runImageCli }[agent.driver];
    try {
      if (node.config.outputType === 'json') {
        if (node.config.structured) throw new Error('Choose JSON or a list of responses.');
        const prompt = requirePrompt(input) + '\n\nReturn only valid JSON matching the request. No Markdown fences, commentary or files.';
        const reply = await run(agent, node.config, { ...input, prompt }, root, services, node);
        // Keep model-supplied kind/path fields separate from Relay file references.
        try {
          return { kind: 'json', value: JSON.parse(reply) };
        } catch {
          throw new Error(agent.name + ' returned invalid JSON. Describe the required fields in your prompt.');
        }
      }
      if (!node.config.structured) return await run(agent, node.config, input, root, services, node, workflow);
      if (node.config.outputType && node.config.outputType !== 'text') throw new Error('Structured output requires Text output.');
      const choices = allowedResponses(node.config);
      const prompt = requirePrompt(input) + '\n\nChoose exactly one of ' + JSON.stringify(choices) +
        (['codex','antigravity','claude'].includes(agent.driver) ? ' as the answer field.' : '. Reply with only the exact choice.');
      const answer = await run(agent, node.config, { ...input, prompt }, root, services, node);
      if (typeof answer !== 'string' || !choices.includes(answer.trim())) throw new Error('Unexpected response. Expected one of ' + JSON.stringify(choices));
      return answer.trim();
    } catch (error) {
      if (error.name === 'TimeoutError' && agent.timeout) {
        throw new Error(agent.name + ' timed out after ' + agent.timeout / 1000 + ' seconds. Adjust Execution timeout in the Inspector.');
      }
      throw error;
    }
  }
  switch (node.type) {
    case 'quota': {
      const {provider}=node.config;
      if(!['codex','claude','antigravity'].includes(provider)) throw Error('Choose a quota provider.');
      if(!services.quotas.has(provider)) services.quotas.set(provider,
        readQuota(runProcess,definitions.get(provider),provider,services.signal).catch(()=>{
          services.signal.throwIfAborted();
          return [];
        }));
      return quotaReport(node.config,await services.quotas.get(provider));
    }
    case 'playback': {
      const {path} = await readWave(root,asText(input.audio));
      return {kind:'file',mediaType:'audio/wav',path};
    }
    case 'bash': return runBash(node.config,asText(input.stdin),root,services.signal);
    case 'chat': {
      const message = asText(input.runMessage ?? input.external ?? chat.message).trim();
      if (!message) throw new Error('Send a message in Chat or connect external text.');
      const paths = chat.attachments ?? (chat.attachment ? [{kind:'file',path:chat.attachment}] : []);
      if (!Array.isArray(paths)) throw new Error('Invalid chat attachments.');
      const lines=[];
      for (const item of paths) {
        if (!['file','folder'].includes(item?.kind)) throw new Error('Expected a file or folder.');
        const {path}=await selectPath(root,item.path,item.kind);
        lines.push('Attached '+item.kind+': '+path);
        if (item.kind==='file' && /\.(png|jpe?g|gif|webp)$/i.test(path)) input.chatImages.push(path);
      }
      return lines.length ? message+'\n\n'+lines.join('\n') : message;
    }
    case 'memory': {
      const text = asText(input.message);
      if (!text.trim()) throw new Error('Connect a message to Memory.');
      const history = chatHistory(chat.history ?? [], node.config.limit, asText(input.system).trim());
      return {kind:'conversation', text, history};
    }
    case 'ask': {
      const question = asText(input.question ?? node.config.question).trim();
      if (!question || !chat.ask) throw new Error('Ask User needs a question and an interactive run.');
      return chat.ask(question);
    }
    case 'reply':
      if (!Object.hasOwn(input,'value')) throw new Error('Connect a result to Chat Output.');
      return input.value;
    case 'text':
    case 'combine':
    case 'cleanMarkdown':
    case 'join': return evaluateText(node, input);
    case 'microphone': {
      if (!node.config.path) throw new Error('Record audio and press Stop before running Whisper.');
      return (await selectPath(root, node.config.path, 'file')).path;
    }
    case 'file':
    case 'folder': {
      const location = Object.hasOwn(input, 'path') ? asText(input.path) : node.config.path;
      if (input.folder && input.folder.kind !== 'folder') throw new Error('Connect a Folder node.');
      const { path, info, projectPath } = await selectPath(input.folder?.path ?? root, location, node.type);
      if (input.folder && isAbsolute(projectPath)) throw new Error('File is outside the connected folder.');
      if (node.type === 'file' && node.config.mode === 'text') {
        if (info.size > maxText) throw new Error('Choose a text file smaller than 128 KB.');
        const contents = await readFile(path);
        if (contents.includes(0)) throw new Error('Choose a text file or switch this node to Path mode.');
        return new TextDecoder('utf-8', { fatal: true }).decode(contents);
      }
      return node.type === 'file' ? path : { kind: 'folder', path };
    }
    case 'branch': {
      const value = asText(input.value).trim();
      if (!allowedResponses(node.config).includes(value)) throw new Error('No branch matches “' + value.slice(0, 100) + '”.');
      return value;
    }
    case 'stopStrata':
      if (!Object.hasOwn(input,'value')) throw Error('Connect a value after the last Strata request.');
      await stopLocalServer('strata',node.config.launcher || types.strata?.launcher);
      return input.value;
    case 'preview':
      if (!Object.hasOwn(input, 'value')) throw new Error('Connect a value to preview.');
      return input.value;
    case 'save': return saveResult(node.config, input, root);
  }
}

export async function executeWorkflow(project, root, groupId = null, previous = {}, signal = new AbortController().signal, onProgress, chat = {}) {
  if (groupId === null) project = openingWorkflow(project);
  if (!project.nodes.length) throw new Error('Add a node before running the workflow.');
  const group = project.groups?.find(item => item.id === groupId);
  if (groupId !== null && !group) throw new Error('Unknown sub-workflow.');
  const plan = group && groupPlan(project, group);
  const nodesById = new Map(project.nodes.map(node => [node.id, node]));
  const pending = [];
  const completed = new Map();
  const attachments = new Map();
  const reused = [];
  for (const node of project.nodes) {
    if (plan && !plan.required.has(node.id)) continue;
    if (plan?.external.has(node.id)) {
      if (!Object.hasOwn(previous, node.id)) {
        throw new Error('Run “' + node.name + '” first or include it in this sub-workflow.');
      }
      completed.set(node.id, { status: 'success', output: previous[node.id] });
      attachments.set(node.id, imagePaths(node, previous[node.id]));
      reused.push(node.name);
    } else {
      pending.push(node);
    }
  }
  const traversed = new Set();
  const incoming = new Map(project.nodes.map(n => [n.id, project.edges.filter(e => e.target === n.id)]));
  const regions = loopRegions(pending, project.edges);
  const owners = new Map();
  for (const region of regions) for (const id of region.ids) {
    if (owners.has(id)) throw new Error('Use Collect before joining different loops or starting another For Each.');
    owners.set(id, region);
  }
  const groups = new Map((project.groups ?? []).map(g => [g.id,g]));
  const links = group ? [] : project.edges.filter(isControl);
  const units = pending.filter(n => !owners.has(n.id) || owners.get(n.id).loop === n)
    .map(node => {
      const region = owners.get(node.id);
      const ids = region?.ids ?? new Set([node.id]);
      const dependencies = [...ids].flatMap(id => incoming.get(id)).filter(e => !ids.has(e.source));
      const waits = links.filter(e => groups.get(e.target).nodeIds.some(id => ids.has(id)));
      for (const edge of waits) {
        if (edge.input === 'condition') dependencies.push(edge);
        else for (const source of groups.get(edge.source).nodeIds) dependencies.push({source});
      }
      return {node, region, dependencies, waits, ids};
    });
  const services = workflowServices(pending, root, signal);
  services.quotas=new Map();
  const outputFor=(wire,result)=>nodesById.get(wire.source)?.type==='quota'?quotaValue(result,wire.output):result;
  const speechQueues = new Map();
  function startSpeech(source) {
    if (!chat.audio || chat.speech===false || !chatNodes.has(source)) return;
    // Do not run ahead of gates, loops, groups, or unrelated consumers.
    const eligible = n=>n && visible(n.id) && !owners.has(n.id) && pending.some(p=>p.id===n.id) &&
      !(project.groups ?? []).some(g=>g.nodeIds.includes(n.id));
    const targets=id=>project.edges.filter(e=>e.source===id).map(e=>nodesById.get(e.target)).filter(eligible);
    const playable=n=>['phonon','piper'].includes(n.type) && targets(n.id).some(p=>p.type==='playback');
    const next=targets(source);
    const cleaner=next.find(n=>n.type==='cleanMarkdown' && targets(n.id).some(playable));
    const voice=targets(cleaner?.id ?? source).find(playable);
    const agent=voice && definitions.get(voice.type);
    if (!agent?.enabled || types[voice.type].problem) return;
    const player=targets(voice.id).find(p=>p.type==='playback');
    const seconds=voice.config.timeoutSeconds;
    const options={...agent,timeout:seconds==null || seconds==='' ? agent.timeout : Number(seconds)*1000};
    const queue=sentenceQueue(
      prompt=>runSpeech(options,voice.config,{prompt,chunk:true},root,services,voice,project.name),
      audio=>chat.audio({player:player.id,audio}),
      cleaner ? cleanMarkdown : undefined
    );
    speechQueues.set(voice.id,queue);
    return queue;
  }
  const chatNodes = new Set(project.nodes.filter(n=>n.type==='chat').map(n=>n.id));
  for (const id of chatNodes) for (const edge of project.edges) if (edge.source===id) chatNodes.add(edge.target);
  const visible = id => !group || group.nodeIds.includes(id);
  async function runNode(node, results, imagesByNode, iteration) {
    signal.throwIfAborted();
    const wires = incoming.get(node.id);
    const step = {nodeId: node.id, name: node.name};
    const gate = isGate(node.type);
    const failed = wires.map(e => results.get(e.source)).find(s => s.status !== 'success' && !s.inactive);
    const inactive = new Set(wires.filter(e => {
      const source = nodesById.get(e.source);
      const prior = results.get(e.source);
      if (prior.inactive) return true;
      if (prior.status !== 'success') return false;
      if (source.type==='ifElse') return prior.route!==e.output;
      if (source.type === 'branch') return source.config.responses[e.output].trim() !== prior.output;
      return e.input === 'onlyIf' && outputFor(e,prior.output) !== true;
    }));
    if (failed) Object.assign(step, {status:'skipped', message:'Input failed in ' + failed.name + '. ' + failed.message});
    else if (chat.speech === false && (types[node.type]?.driver === 'tts-cli' || node.type === 'playback')) {
      Object.assign(step,{status:'skipped',inactive:true,message:'Speak replies is off.'});
    }
    else if (!gate && [...inactive].some(e=>node.type!=='ifElse'||e.input==='value')) Object.assign(step, {status:'skipped', inactive:true, message:'Condition not met.'});
    else {
      if (visible(node.id)) for (const wire of wires) if (!inactive.has(wire)) traversed.add(wire.id);
      onProgress?.(node.id, 'running', iteration);
      try {
        const input = Object.fromEntries(wires.map(edge => {
          if (node.type==='compare' && inactive.has(edge)) throw Error('Comparison input is inactive.');
          const condition=gate || (node.type==='ifElse' && edge.input!=='value');
          if (condition && inactive.has(edge)) return [edge.input, false];
          if (condition && ['ifElse','branch'].includes(nodesById.get(edge.source).type)) return [edge.input, true];
          const value = edge.source === iteration?.loopId
            ? loopValue(nodesById.get(edge.source), edge.output, iteration.item, iteration.index)
            : outputFor(edge,results.get(edge.source).output);
          return [edge.input, value];
        }));
        if (input.prompt?.kind === 'conversation') {
          input.history = input.prompt.history;
          input.prompt = input.prompt.text;
        }
        const images = [...new Set(wires.filter(edge=>node.type==='ifElse'?edge.input==='value':edge.input!=='system').flatMap(edge => imagesByNode.get(edge.source) ?? []))];
        if (['strata','codex','antigravity','claude'].includes(types[node.type]?.driver)) {
          if (types[node.type]?.driver==='strata') input.images = images;
          if (!iteration && chatNodes.has(node.id)) {
            input.conversation = chat.conversation;
          }
          // Only expose plain answers explicitly wired to Chat Output.
          const live = chat.stream && !iteration && !node.config.structured && (!node.config.outputType || node.config.outputType==='text') &&
            project.edges.some(e=>e.source===node.id && nodesById.get(e.target)?.type==='reply' && visible(e.target));
          const speech = live && startSpeech(node.id);
          if (live || (chat.stream && input.conversation)) input.notify = event => {
            if (!live && !(event.phase || event.tool || event.thinking)) return;
            if (event.delta && speech) speech.add(event.delta,event.itemId);
            if (event.timings) step.timings = event.timings;
            chat.stream({source:node.id,...event});
          };
        }
        if (speechQueues.has(node.id)) input.speechQueue = speechQueues.get(node.id);
        if (node.type==='chat') input.chatImages=images;
        if(node.type==='ifElse') {
          step.route=selectRoute(node,input);
          step.output=Object.hasOwn(input,'value')?input.value:true;
        } else if (gate) step.output = evaluateGate(node, input);
        else if (node.type === 'foreach') {
          step.output = {kind:'json', value:loopArray(input.value, node.config.arrayPath)};
        } else if (node.type === 'collect') {
          if (!iteration || !Object.hasOwn(input, 'value')) throw new Error('Connect a result inside For Each to Collect’s Value input.');
          step.output = input.value;
        } else step.output = await evaluate(node, input, root, services, chat, project.name, project);
        if (types[node.type]?.driver==='audio-cli' && !step.output.trim()) {
          Object.assign(step,{status:'skipped',inactive:true,noSpeech:true,message:'No speech detected. Try recording again.'});
        } else {
          if (node.type === 'chat') chat.received?.(step.output);
          imagesByNode.set(node.id, ['ifElse','chat','memory'].includes(node.type) ? images : imagePaths(node, step.output, images));
          Object.assign(step, {status:'success', message:node.type==='ifElse' ?
            'Selected '+(node.config.routes[step.route]||routeName(node,step.route)) : input.images?.length ? 'Completed with ' +
            images.length + (images.length === 1 ? ' image' : ' images') : 'Completed'});
        }
      } catch (error) {
        signal.throwIfAborted();
        Object.assign(step, {status:'error', message:error.message});
      }
    }
    onProgress?.(node.id, step.status, iteration);
    results.set(node.id, step);
    return step;
  }

  async function runLoop({loop, ids}) {
    const head = await runNode(loop, completed, attachments);
    const items = head.output?.value ?? [];
    const body = [...ids].filter(id => id !== loop.id);
    const sorted = [];
    while (body.length) {
      const i = body.findIndex(id => incoming.get(id).every(e => !body.includes(e.source)));
      if (i < 0) throw new Error('Loop body has a circular dependency.');
      sorted.push(nodesById.get(body.splice(i, 1)[0]));
    }
    const summaries = new Map(sorted.map(n => [n.id, {count:0, values:[]}]));
    const errors = [];
    const stop = loop.config.onError !== 'continue';
    let processed = 0;
    async function runItem(index) {
      const results = new Map(completed);
      const images = new Map(attachments);
      const iteration = {loopId:loop.id, index, total:items.length, item:items[index]};
      for (const node of sorted) {
        const step = await runNode(node, results, images, iteration);
        if (step.status === 'error') break;
      }
      return results;
    }
    const width = loop.config.execution === 'parallel' ? 2 : 1;
    for (let start = 0; start < items.length; start += width) {
      signal.throwIfAborted();
      const batch = await Promise.allSettled(Array.from({length:Math.min(width,items.length-start)}, (_,i) => runItem(start+i)));
      for (const result of batch) {
        if (result.status === 'rejected') throw result.reason;
        processed++;
        for (const node of sorted) {
          const step = result.value.get(node.id);
          if (!step) break;
          const summary = summaries.get(node.id);
          if (step.status === 'error') {
            errors.push('Item ' + processed + ' · ' + node.name + ' · ' + step.message);
            summary.error ??= errors.at(-1);
            break;
          }
          if (step.status !== 'success') continue;
          summary.count++;
          summary.last = step.output;
          if(node.type==='ifElse') summary.route=step.route;
          if (node.type === 'collect') summary.values.push(step.output?.kind === 'json' ? step.output.value : step.output);
        }
      }
      if (stop && errors.length) break;
    }
    const halted = stop && errors.length > 0;
    if (head.status === 'success') {
      head.message = processed + ' / ' + items.length + ' items';
      if (errors.length) {
        head.status = 'error';
        head.message += ' · ' + errors.length + ' failed. ' + errors.slice(0, 3).join(' · ');
      }
    }
    for (const node of sorted) {
      const summary = summaries.get(node.id);
      const step = {nodeId:node.id, name:node.name, status:'success', message:summary.count + ' results'};
      if (summary.route!==undefined) step.route=summary.route;
      if (summary.error && (halted || node.type !== 'collect')) Object.assign(step,{status:'error',message:summary.error});
      else if (node.type === 'collect' && head.output && !halted) step.output = {kind:'json',value:summary.values};
      else if (node.type !== 'collect' && summary.count) step.output = summary.last;
      else Object.assign(step, {status:'skipped',inactive:head.inactive, message:halted ? 'Loop stopped.' : 'No items processed.'});
      completed.set(node.id, step);
      onProgress?.(node.id, step.status);
    }
    onProgress?.(loop.id, head.status);
  }

  try {
    while (units.length) {
      signal.throwIfAborted();
      const index = units.findIndex(u => u.dependencies.every(e => completed.has(e.source)));
      if (index < 0) throw new Error('The workflow contains a loop.');
      const [{node,region,waits,ids}] = units.splice(index,1);
      const blocked = waits.find(edge => {
        if (edge.input === 'condition') {
          const step = completed.get(edge.source);
          const source = nodesById.get(edge.source);
          if(source.type==='ifElse') return step.status!=='success'||step.route!==edge.output;
          return step.status !== 'success' || (source.type === 'branch'
            ? source.config.responses[edge.output].trim() !== step.output
            : outputFor(edge,step.output) !== true);
        }
        const steps = groups.get(edge.source).nodeIds.map(id => completed.get(id));
        return !steps.some(s => s.status === 'success') ||
          steps.some(s => s.status !== 'success' && !s.inactive);
      });
      if (blocked) {
        const message = blocked.input === 'condition' ? 'Sub-workflow condition not met.' :
          groups.get(blocked.source).name + ' did not complete successfully.';
        for (const id of ids) {
          completed.set(id, {nodeId:id, name:nodesById.get(id).name, status:'skipped',
            message});
          onProgress?.(id,'skipped');
          await services.release(nodesById.get(id));
        }
        continue;
      }
      for (const edge of waits) traversed.add(edge.id);
      if (region) {
        await runLoop(region);
        for (const id of region.ids) await services.release(nodesById.get(id));
      } else {
        await runNode(node, completed, attachments);
        await services.release(node);
      }
    }
  } finally {
    await Promise.all([...speechQueues.values()].map(q=>q.idle()));
    await services.close();
  }

  for (const step of completed.values()) {
    if (step.output?.kind === 'conversation') step.output = step.output.text;
  }
  return {
    id: crypto.randomUUID(),
    ...(group && { groupId, groupName: group.name, reused }),
    at: new Date().toISOString(),
    status: [...completed.values()].some(step => step.status === 'error') ? 'error' : 'success',
    steps: [...completed.values()].filter(step => !group || group.nodeIds.includes(step.nodeId)),
    traversed: [...traversed],
  };
}
