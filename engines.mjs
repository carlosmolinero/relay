import {join, dirname, resolve} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';

export const enginesDir=fileURLToPath(new URL('./engines/',import.meta.url));
export const localEngines=process.env.RELAY_LOCAL_ENGINES_DIR || join(enginesDir,'local');
export const validKey=id=>typeof id==='string' && /^[a-z][a-z0-9_-]{0,63}$/.test(id) && !(id in Object.prototype);
const string=s=>typeof s==='string' && s.trim() && !s.includes('\0');
const fields=['model','modelPath','visionPath','port','contextSize','gpuLayers'];

export function validateEngine(engine) {
  if (engine.driver!=='openai-compatible' || !string(engine.name) ||
      !(engine.command===null || string(engine.command))) throw Error('Expected an openai-compatible engine with a name and a command or null.');
  if (engine.checkModel!==undefined && typeof engine.checkModel!=='boolean') throw Error('checkModel must be true or false.');
  if (engine.env!==undefined && (!engine.env || typeof engine.env!=='object' || Array.isArray(engine.env) ||
      Object.values(engine.env).some(value=>typeof value!=='string'))) throw Error('Expected environment variables with string values.');
  for (const key of ['args','visionArgs']) {
    const args=engine[key] ?? [];
    if (!Array.isArray(args) || !args.every(string)) throw Error('Expected a list of arguments.');
    for (const arg of args) for (const [,field] of arg.matchAll(/\{(\w+)\}/g))
      if (!fields.includes(field)) throw Error('Unknown engine placeholder '+field);
  }
  for(const [key,min,max] of [['port',1,65535],['contextSize',0,2147483647],['gpuLayers',-1,2147483647]]) {
    if (engine[key]!==undefined && (!Number.isInteger(engine[key]) || engine[key]<min || engine[key]>max)) throw Error('Invalid '+key);
  }
  return engine;
}

export function modelConfig(id,config,source,getEngine) {
  function launcher(item) {
    if (!item.engine) return item;
    if (!validKey(item.engine)) throw Error('Invalid engine ID.');
    const engine=getEngine(item.engine);
    const options={...engine,...item};
    validateEngine({...options,driver:engine.driver});
    const {port,model,visionPath,command}=options;
    if (!port || !string(model)) throw Error('Set a port and model for '+id+'.');
    if (visionPath && command && ![...(options.args??[]),...(options.visionArgs??[])].some(a=>a.includes('{visionPath}')))
      throw Error('The engine has no projector argument. Configure visionArgs or use vision for a built-in encoder.');
    const base=dirname(source);
    const path=value=>value.startsWith('~/') ? join(homedir(),value.slice(2)) : resolve(base,value);
    const values={...options,model};
    for (const key of ['modelPath','visionPath']) if (values[key]) values[key]=path(values[key]);
    const args=command ? [...(options.args??[]),...(visionPath ? options.visionArgs??[] : [])].map(arg=>
      arg.replace(/\{(\w+)\}/g,(_,key)=>{
        if (!fields.includes(key) || values[key]==null || values[key]==='') throw Error('Missing '+key+' for '+id+'.');
        return String(values[key]);
      })) : [];
    return {...item,command,args,env:options.env,screen:options.screen,
      url:item.url || 'http://127.0.0.1:'+port, label:item.label || item.name || id,
      provider:item.provider || item.engine, model,vision:!!visionPath || item.vision===true,
      checkModel:options.checkModel===true,modelFiles:[values.modelPath,values.visionPath].filter(Boolean)};
  }
  if (config.engine) {
    const {model,...rest}=config;
    return {...rest,driver:'strata',launcher:id,launchers:{[id]:launcher(config)}};
  }
  if (config.driver==='strata' && config.launchers) return {...config,launchers:Object.fromEntries(
    Object.entries(config.launchers).map(([key,value])=>[key,launcher(value)]))};
  return config;
}
