import {paths} from './paths.mjs';
import {enginesDir,localEngines,modelConfig,validateEngine,validKey} from './engines.mjs';
import {mkdirSync,rmdirSync,lstatSync,writeFileSync,renameSync,unlinkSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import { accessSync, constants, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, extname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { types, registerAgents } from './src/workflow.js';

// Load bundled and user-installed definitions. The working directory and
// project JSON can supply node settings, never executable definitions.
const bundled = fileURLToPath(new URL('./agents/', import.meta.url));
export const pathEnv = { ...process.env, PATH: [process.env.PATH, join(homedir(), '.local/bin')].filter(Boolean).join(delimiter) };
const drivers = ['antigravity','claude', 'codex', 'strata', 'text-cli', 'image-cli', 'audio-cli', 'tts-cli', 'moss'];
const identifier = /^[a-z][a-z0-9_-]{0,63}$/;
const validId = id => id !== 'prompt' && identifier.test(id) && !(id in Object.prototype);
const nonempty = value => typeof value === 'string' && value.trim() && !value.includes('\0');
const record = value => value && typeof value === 'object' && !Array.isArray(value);

function expand(path, dir) {
  if (!nonempty(path)) throw new Error('Expected a non-empty path or command.');
  if (path === '~' || path.startsWith('~/')) return join(homedir(), path.slice(2));
  if (path.startsWith('{dir}/')) return join(dir, path.slice(6));
  return path;
}

export function executable(command) {
  const dirs = isAbsolute(command) ? [''] : pathEnv.PATH.split(delimiter).filter(isAbsolute);
  const extensions = process.platform === 'win32' && !extname(command) ? ['', '.exe', '.com'] : [''];
  for (const dir of dirs) {
    for (const extension of extensions) {
      try {
        const path = resolve(dir, command + extension);
        accessSync(path, constants.X_OK);
        if (statSync(path).isFile()) return path;
      } catch { /* Continue searching PATH. */ }
    }
  }
}

export function formatArgs(agent, values) {
  const fields = { ...agent.files, ...values };
  return agent.args.map(arg => arg.replace(/\{(\w+)\}/g, (_, key) => {
    if (!Object.hasOwn(fields, key)) throw new Error('Unknown argument placeholder {' + key + '}.');
    return String(fields[key]);
  }));
}

function prepare(id, config, source, serviceDirectory=dirname(source)) {
  const { driver, name, model = '', description = name, help = description, detail = '', enabled = true } = config;
  if (!drivers.includes(driver)) throw new Error('Choose a supported driver.');
  if (!nonempty(name) || name.length > 100 || !nonempty(description) || !nonempty(help) ||
      typeof detail !== 'string' || typeof model !== 'string' || typeof enabled !== 'boolean') throw new Error('Invalid agent metadata.');
  const directory = (id === 'ideogram' && process.env.RELAY_IDEOGRAM_DIR) || config.directory || '.';
  const runtime = join(paths.runtimes, id);
  const dir = directory === '{runtime}' ? runtime : resolve(dirname(source), expand(directory, dirname(source)));
  const { timeoutSeconds = 600, startupTimeoutSeconds = 180 } = config;
  for (const [key, value] of Object.entries({ timeoutSeconds, startupTimeoutSeconds })) {
    if (!Number.isInteger(value) || value < 0 || value > 86400) throw new Error('Invalid ' + key + '.');
  }
  const timeout = timeoutSeconds * 1000;
  const agent = { id, driver, name, model, timeout, startupTimeout: startupTimeoutSeconds * 1000, enabled, args: config.args ?? [], files: {} };
  const meta = { id, driver, name, description, help, detail, model, enabled, timeoutSeconds, startupTimeoutSeconds };
  if (config.category!==undefined) {
    if (typeof config.category!=='string' || config.category.trim().length>60 || /[\x00-\x1f\x7f]/.test(config.category))
      throw Error('Category must be a single line of up to 60 characters.');
    meta.category=config.category.trim();
  }
  if (driver==='text-cli' && config.modelFlag!==undefined) {
    if (!['--model','-m'].includes(config.modelFlag)) throw Error('Choose --model or -m for modelFlag.');
    agent.modelFlag=config.modelFlag;
  }
  if (driver==='audio-cli') agent.transcribeOnly=meta.transcribeOnly=config.transcribeOnly===true;
  const missing = [];
  function command(path) {
    const expanded = path === '{python}' ? join(runtime, paths.python) : expand(path, dir);
    const requested = /[\\/]/.test(expanded) ? resolve(dir, expanded) : expanded;
    const found = executable(requested);
    if (!found) missing.push(requested);
    return found || requested;
  }
  if (!Array.isArray(agent.args) || !agent.args.every(arg => typeof arg === 'string' && !arg.includes('\0'))) {
    throw new Error('args must be an array of strings.');
  }
  function service(value) {
    const url = new URL(value.url);
    if (url.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
        url.username || url.password || url.search || url.hash) throw new Error('Expected a local HTTP URL.');
    if (value.screen && !/^[a-zA-Z0-9_-]+$/.test(value.screen)) throw new Error('Invalid screen name.');
    const args = (value.args ?? []).map(arg => expand(arg, dir));
    return { url: url.href.replace(/\/$/, ''), args, env: value.env, screen: value.screen,
      command: value.command ? expand(value.command, dir) : null };
  }
  function services(names = []) {
    return names.map(key => {
      if (!validId(key)) throw new Error('Invalid service ID.');
      const local = join(serviceDirectory, 'services', key + '.json');
      const path = existsSync(local) ? local : join(bundled, 'services', key + '.json');
      return { id: key, ...service(JSON.parse(readFileSync(path, 'utf8'))) };
    });
  }
  if (driver === 'strata') {
    if (!record(config.launchers) || !Object.keys(config.launchers).length) throw new Error('Define at least one launcher.');
    agent.pi = expand(config.pi ?? 'pi', dir);
    agent.piServices = services(config.piServices);
    meta.piDriveAvailable = process.platform==='win32';
    meta.piDocker = agent.piDocker = config.piDocker === true;
    agent.piDir = config.piDir ? expand(config.piDir,dir) : undefined;
    meta.warmLaunchers = Object.keys(config.launchers).filter(key=>config.launchers[key]?.keepAlive===true);
    meta.launcher = config.launcher;
    meta.mode = config.mode ?? 'direct';
    if (!['direct', 'pi'].includes(meta.mode)) throw new Error('Invalid Strata mode.');
    agent.launchers = {};
    meta.launchers = {};
    for (const [key, value] of Object.entries(config.launchers)) {
      if (!validId(key) || !nonempty(value?.label) || !nonempty(value.model) || !nonempty(value.provider)) throw new Error('Invalid launcher.');
      agent.launchers[key] = { ...service(value), keepAlive:value.keepAlive===true, model: value.model, checkModel: value.checkModel, modelFiles:value.modelFiles, provider: value.provider, vision: value.vision === true };
      meta.launchers[key] = value.label;
      meta.launcher ??= key;
    }
    if (!Object.hasOwn(agent.launchers, meta.launcher)) meta.launcher = Object.keys(meta.launchers)[0];
  } else if (driver === 'moss') {
    Object.assign(agent, service(config));
    if (!nonempty(config.preset)) throw new Error('Missing MOSS preset.');
    if (config.command && agent.args[0] === 'start') throw new Error('Use the foreground MOSS serve command so Relay can stop it.');
    agent.preset = config.preset;
    agent.services = services(config.services);
  } else {
    agent.command = command(config.command);
  }
  if (driver === 'tts-cli') {
    if (!record(config.voices) || !Object.hasOwn(config.voices,model) || !agent.args.includes('{output}')) throw new Error('Choose a default voice and include {output}.');
    agent.voices = Object.create(null);
    meta.voices = {};
    for (const [id,label] of Object.entries(config.voices)) {
      if (!/^[a-zA-Z][\w-]*$/.test(id) || !nonempty(label)) throw new Error('Invalid voice.');
      agent.voices[id] = config.voiceFormat === 'name' ? id : join(dir,id+'.onnx');
      meta.voices[id] = label;
    }
  }
  if (driver === 'image-cli' || driver === 'moss') {
    for (const dimension of ['width', 'height']) {
      const value = config[dimension] ?? 512;
      if (!Number.isInteger(value) || value < 256 || value > 1536 || value % 16) throw new Error('Invalid ' + dimension + '.');
      meta[dimension] = String(value);
    }
    if (meta.width * meta.height > 1024 ** 2) throw new Error('Default dimensions exceed 1,048,576 pixels.');
  }
  if (['text-cli','audio-cli','image-cli','tts-cli'].includes(driver)) {
    if (config.files !== undefined && !record(config.files)) throw new Error('files must map names to paths.');
    for (const [key, value] of Object.entries(config.files ?? {})) {
      if (!/^\w+$/.test(key) || key in Object.prototype || ['prompt','model','output','width','height','seed'].includes(key)) {
        throw new Error('Invalid file placeholder ' + key + '.');
      }
      const path = typeof value==='string' && value.startsWith('{runtime}/')
        ? resolve(runtime,value.slice(10)) : resolve(dir, expand(value, dir));
      agent.files[key] = path;
      try {
        accessSync(path, constants.R_OK);
        if (!statSync(path).isFile()) missing.push(path);
      } catch { missing.push(path); }
    }
    if (driver === 'image-cli' && !agent.args.some(arg => arg.includes('{output}'))) throw new Error('Include {output} in args.');
    if (driver === 'tts-cli') formatArgs(agent,{model,output:''});
    else if (driver === 'audio-cli') formatArgs(agent, {model, audio:'', language:'', task:'', format:''});
    else formatArgs(agent, driver === 'image-cli' ? { model, prompt: '', width: 0, height: 0, seed: 0, output: '' } : { model });
  }
  if (!enabled) meta.problem = 'Disabled on this computer.';
  else if (missing.length) meta.problem = 'Missing ' + missing.join(', ') + '.';
  return { agent, meta };
}

export function loadAgents(base, local, pending) {
  const definitions = new Map();
  const catalog = [];
  const errors = [];
  const names = dir => existsSync(dir) ? readdirSync(dir).filter(name => name.endsWith('.json')).sort() : [];
  const exists=path=>path===pending?.path ? pending.value!==null : existsSync(path);
  const read = path => {
    if (path===pending?.path) return pending.value;
    const data = JSON.parse(readFileSync(path, 'utf8'));
    if (!record(data)) throw new Error('Expected a JSON object.');
    return data;
  };
  const getEngine=id=>{
    const standard=join(enginesDir,id+'.json'),override=join(localEngines,id+'.json');
    if (!exists(standard) && !exists(override)) throw Error('Missing engine '+id+'.');
    return validateEngine({...(exists(standard)?read(standard):{}),...(exists(override)?read(override):{})});
  };
  const files=new Set([...names(base), ...names(local)]);
  if (pending?.kind==='agents') files.add(pending.id+'.json');
  for (const file of files) {
    const id = file.slice(0, -5);
    const standard = join(base, file);
    const override = join(local, file);
    const source = exists(override) ? override : standard;
    if (!exists(source)) continue;
    let defaults;
    try {
      if (!validId(id) || (Object.hasOwn(types, id) && !types[id].driver)) throw new Error('Invalid or reserved agent ID.');
      defaults = existsSync(standard) ? read(standard) : {};
      const localConfig = source === standard ? {} : read(override);
      const config = { ...defaults, ...localConfig };
      if (id==='claude' && config.driver==='text-cli' && config.modelFlag==='--model' &&
          JSON.stringify(config.args)==='["-p","--output-format","text"]') config.driver='claude';
      const origin=existsSync(standard) && !localConfig.directory ? standard : source;
      const { agent, meta } = prepare(id, modelConfig(id,config,origin,getEngine), origin, local);
      meta.engine=config.engine;
      if (agent.launchers) {
        const launcher=agent.launchers[meta.launcher];
        const unavailable=launcher.modelFiles?.find(path=>!existsSync(path));
        meta.setup=unavailable ? 'Missing '+unavailable : launcher.command && !executable(launcher.command) ? 'Missing '+launcher.command+' unless the server is already running.' : '';
      }
      // Trust is machine-local. Never inherit it from a bundled agent or graph.
      if (agent.driver==='codex' && source===override) {
        const trusted=localConfig.trustedMcpServers ?? {};
        if (!record(trusted)) throw new Error('Expected a local MCP server map.');
        for (const [name,server] of Object.entries(trusted)) {
          if (!/^[a-zA-Z0-9_-]+$/.test(name) || !record(server) || !isAbsolute(server.command) ||
              (server.runtimeDirectory !== undefined && !isAbsolute(server.runtimeDirectory)) ||
              !Array.isArray(server.args) || !server.args.every(arg=>typeof arg==='string')) {
            throw new Error('Trusted MCP entries require a server name, absolute command and argument list.');
          }
        }
        agent.trustedMcpServers=trusted;
        meta.trustedMcpNames=Object.keys(trusted);
        const browser=localConfig.browserMcpServer;
        if (browser!==undefined && (typeof browser!=='string' || !/^[a-zA-Z0-9_-]+$/.test(browser)))
          throw Error('Expected a browser MCP server name.');
        agent.browserServers=meta.trustedMcpNames.filter(name=>name===browser ||
          /^(playwright|puppeteer|browser|chrome-devtools)(-mcp)?$/i.test(name));
        meta.browserServers=agent.browserServers;
      }
      meta.source = source === standard ? 'agents/' + file : source;
      definitions.set(id, agent);
      catalog.push(meta);
    } catch (error) {
      errors.push(file + ' — ' + error.message);
      // Keep existing graphs editable if a local override contains a typo.
      if (source !== standard && defaults?.driver) {
        try {
          const { agent, meta } = prepare(id, { ...modelConfig(id,defaults,standard,getEngine), enabled: false }, standard);
          definitions.set(id, agent);
          catalog.push({ ...meta, source: override, problem: 'Invalid local configuration.' });
        } catch { /* The bundled definition is also invalid. */ }
      }
    }
  }
  return { definitions, catalog, errors };
}

const localDir=paths.agents;
export const { definitions, catalog, errors } = loadAgents(bundled,localDir);
registerAgents(catalog);
for (const issue of errors) console.warn('Relay agent configuration:', issue);
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  for (const entry of catalog) console.log(entry.name + ' (' + entry.source + ') — ' + (entry.problem || entry.setup || 'Configured'));
  if (errors.length) process.exitCode = 1;
}

// Definitions are trusted local programs. Project data never enters this API.
function folders(kind) {
  if (kind==='agents') return [bundled,localDir];
  if (kind==='engines') return [enginesDir,localEngines];
  throw Error('Unknown definition category.');
}
function configAt(path) {
  if (!existsSync(path)) return {};
  const data=JSON.parse(readFileSync(path,'utf8'));
  if (!record(data)) throw Error('Expected a JSON object.');
  return data;
}
export function managerList(kind,onlyId) {
  const [base,local]=folders(kind);
  const files=dir=>existsSync(dir)?readdirSync(dir).filter(f=>f.endsWith('.json') && validKey(f.slice(0,-5))):[];
  const names=onlyId===undefined ? [...new Set([...files(base),...files(local)])].sort() :
    validKey(onlyId) && [base,local].some(dir=>existsSync(join(dir,onlyId+'.json'))) ? [onlyId+'.json'] : [];
  return names.map(file=>{
    const id=file.slice(0,-5),standard=join(base,file),override=join(local,file);
    const row={id,bundled:existsSync(standard),local:existsSync(override)};
    try {
      const config={...configAt(standard),...configAt(override)};
      delete config.trustedMcpServers;
      row.config=config;
      if (kind==='engines') validateEngine(config);
      else {
        const profile=catalog.find(a=>a.id===id);
        row.issue=errors.find(msg=>msg.startsWith(file+' — ')) || profile?.problem || profile?.setup;
      }
    } catch (error) {row.issue=error.message;}
    return row;
  });
}
export function manageDefinition({kind,id,config,action}) {
  const [base,local]=folders(kind);
  if (!validKey(id) || !['save','create','reset','check'].includes(action)) throw Error('Choose a valid definition ID and action.');
  const path=join(local,id+'.json'),standard=join(base,id+'.json');
  if (action==='create' && (existsSync(path)||existsSync(standard))) throw Error('That ID is already in use.');
  const defaults=configAt(standard);
  if (action==='save' && !existsSync(path) && !existsSync(standard)) throw Error('This definition no longer exists. Add it again.');
  let value=null;
  if (action!=='reset') {
    if (!record(config) || 'trustedMcpServers' in config) throw Error('Use a JSON object. Use the MCP trust tab for server permissions.');
    if (kind==='engines') validateEngine(config);
    const prior=configAt(path);
    value=Object.fromEntries(Object.entries(config).filter(([key,v])=>JSON.stringify(defaults[key])!==JSON.stringify(v)));
    if (prior.trustedMcpServers) value.trustedMcpServers=prior.trustedMcpServers;
  } else if (existsSync(path) && configAt(path).trustedMcpServers) {
    throw Error('This definition includes local MCP trust. Edit or disable it instead.');
  }
  return commitDefinition({kind,id,path,value,action,local});
}

export function saveMcpTrust(name,bridge) {
  const path=join(localDir,'codex.json');
  const value=configAt(path);
  const trusted={...value.trustedMcpServers};
  if (bridge) trusted[name]=bridge;
  else delete trusted[name];
  if (Object.keys(trusted).length) value.trustedMcpServers=trusted;
  else delete value.trustedMcpServers;
  return commitDefinition({kind:'agents',id:'codex',path,value,action:'save',local:localDir});
}

function commitDefinition({kind,id,path,value,action,local}) {
  const next=loadAgents(bundled,localDir,{kind,id,path,value});
  const issue=next.errors.find(msg=>kind==='agents' ? msg.startsWith(id+'.json — ') : !errors.includes(msg));
  if (issue && action!=='reset') throw Error(issue);
  if (kind==='engines' && issue) throw Error(issue);
  if (action==='check') {
    const profile=next.catalog.find(a=>a.id===id);
    return {ready:!profile?.problem && !profile?.setup,message:profile?.problem || profile?.setup || 'Configuration valid. No process started.'};
  }
  if (value===null) unlinkSync(path);
  else {
    mkdirSync(local,{recursive:true});
    const tmp=join(local,randomUUID()+'.tmp');
    try {
      writeFileSync(tmp,JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});
      renameSync(tmp,path);
    } finally { if (existsSync(tmp)) unlinkSync(tmp); }
  }
  for(const entry of catalog) delete types[entry.id];
  definitions.clear();
  for(const [key,def] of next.definitions) definitions.set(key,def);
  catalog.splice(0,catalog.length,...next.catalog);
  errors.splice(0,errors.length,...next.errors);
  registerAgents(catalog);
  return {ok:true};
}


const setupDirectory=join(localDir,'settings');
const preference=join(setupDirectory,'setup.json');
export function setupPreference(id) {
  if (id===undefined) return {id:configAt(preference).id??''};
  const agent=definitions.get(id);
  if (id!=='' && (!agent?.enabled || !['text-cli','codex','antigravity','claude','strata'].includes(agent.driver) ||
      catalog.find(entry=>entry.id===id)?.problem)) throw Error('Choose an enabled, configured text agent.');
  mkdirSync(setupDirectory,{recursive:true});
  const tmp=join(setupDirectory,randomUUID()+'.tmp');
  try {
    writeFileSync(tmp,JSON.stringify({id})+'\n',{flag:'wx',mode:0o600});
    renameSync(tmp,preference);
  } finally { if (existsSync(tmp)) unlinkSync(tmp); }
  return {id};
}

// Machine-only consent. Never accept execution permission from project JSON.
// A directory marker cannot be created by a workflow's Save Result file output.
const bashConsent=join(setupDirectory,'bash-consent-v1');
export function bashAvailable(platform=process.platform) {
  return platform!=='win32' && !!executable('/bin/bash');
}
export function bashEnabled() {
  if (!bashAvailable()) return false;
  try { return lstatSync(bashConsent).isDirectory(); }
  catch { return false; }
}

export function setBashPermission({enabled,confirmation}) {
  if (enabled===false) {
    if (existsSync(bashConsent)) rmdirSync(bashConsent);
  } else {
    if (!bashAvailable()) throw Error('Bash execution requires a Unix system with /bin/bash.');
    if (enabled!==true || confirmation!=='ENABLE BASH') throw Error('Type ENABLE BASH to accept the execution warning.');
    mkdirSync(bashConsent,{recursive:true,mode:0o700});
  }
  return {bashEnabled:bashEnabled()};
}
