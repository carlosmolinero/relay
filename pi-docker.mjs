import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createInterface} from 'node:readline';
import {readFile,writeFile,rename,mkdir,realpath,lstat,readdir} from 'node:fs/promises';
import {join,parse} from 'node:path';
import {piChat} from './sessions.mjs';

const windows=process.platform==='win32';
const docker=windows?join(process.env.SystemRoot,'System32','wsl.exe'):'docker';
const prefix=windows?['-d','Ubuntu','-u','root','--exec','/usr/bin/docker']:[];
const exec=promisify(execFile);
const ctl=(...args)=>exec(docker,[...prefix,...args],{windowsHide:true,timeout:20000});

async function checkTree(dir,budget={left:30000}){
  for(const entry of await readdir(dir,{withFileTypes:true})){
    if(--budget.left<0) throw Error('Select a smaller dedicated Pi folder.');
    const path=join(dir,entry.name);
    const st=await lstat(path);
    if(st.isSymbolicLink()||(!st.isDirectory()&&(!st.isFile()||st.nlink!==1)))throw Error('Remove links and special files from the Pi folder.');
    if(st.isDirectory())await checkTree(path,budget);
  }
}

export async function containerArgs(name,folder,writable,network,drive=false){
  if(writable&&!folder)throw Error('Workspace write requires a folder.');
  const flags=['run','--rm','--pull=never','--name',name,'-i','--init','--read-only','--cap-drop=ALL','--security-opt=no-new-privileges','--pids-limit=128','--memory=2g','--user=1000:1000','--network',network?'bridge':'none','--tmpfs','/tmp:rw,nosuid,nodev,size=512m,mode=1777'];
  if(drive){
    if(!windows)throw Error('C: drive access requires Windows.'); if(!folder)flags.push('--workdir','/mnt/c');
    flags.push('--mount','type=bind,src=/mnt/c,dst=/mnt/c,readonly,bind-recursive=disabled');
  }
  if(folder){
    const path=await realpath(folder);
    if(path===parse(path).root||/[,\r\n"]/.test(path)||windows&&!/^[a-z]:\\/i.test(path)) throw Error('Select a local subfolder without commas.');
    if(!drive||writable||!/^c:/i.test(path))await checkTree(path);
    const src=windows?'/mnt/'+path[0].toLowerCase()+path.slice(2).replaceAll('\\','/'):path;
    flags.push('--workdir',src,'--mount','type=bind,src='+src+',dst='+src+',bind-recursive=disabled'+(writable?'':',readonly'));
  }
  return flags;
}

const allowed=[
 ['cadcraft','list_commands','Find CADCraft commands by name or alias.',{filter:{type:'string'}}],
 ['cadcraft','inspect_drawing','Inspect the active CADCraft drawing, layers and entity counts.',{}],
 ['cadcraft','query_entities','Query CADCraft entities by type or layer.',{type:{type:'string'},layer:{type:'string'}}],
 ['blender','get_objects_summary','Read the Blender scene hierarchy and objects.',{}],
 ['blender','get_blendfile_summary_datablocks','Inspect the active Blender file data blocks.',{}]
];
export function permittedTools(config,servers){
  return allowed.filter(([s])=>config[s+'Access']===true&&Object.hasOwn(servers,s)).map(([server,tool,description,properties])=>({
    server,tool,name:server+'_'+tool,description,parameters:{type:'object',properties,additionalProperties:false}
  }));
}

export async function callTool(tools,servers,{name,args},signal){
  const t=tools.find(item=>item.name===name);
  if(!t||!args||typeof args!=='object'||Array.isArray(args)||Object.entries(args).some(([k,v])=>!Object.hasOwn(t.parameters.properties,k)||typeof v!=='string'||v.length>256))throw Error('Pi tool or arguments denied.');
  const bridge=servers[t.server];
  const child=spawn(bridge.command,bridge.args??[],{windowsHide:true,stdio:['pipe','pipe','ignore'],signal:AbortSignal.any([signal,AbortSignal.timeout(25000)])});
  const send=data=>child.stdin.write(JSON.stringify({jsonrpc:'2.0',...data})+'\n');
  child.stdin.on('error',()=>{});
  try{
    return await new Promise((ok,fail)=>{
      child.on('error',fail);
      child.on('close',()=>fail(Error('MCP server disconnected.')));
      createInterface({input:child.stdout}).on('line',line=>{
        try{
          const r=JSON.parse(line);
          if(r.error)throw Error(r.error.message);
          if(r.id===1){
            send({method:'notifications/initialized'});
            send({id:2,method:'tools/call',params:{name:t.tool,arguments:args}});
          }
          if(r.id===2){
            const text=r.result.content.map(c=>c.text).join('\n').slice(0,32000);
            if(r.result.isError)throw Error(text);
            ok(text);
          }
        }catch(e){fail(e);}
      });
      send({id:1,method:'initialize',params:{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'Relay',version:'1'}}});
    });
  }finally{child.kill();}
}

async function serve(msg,send,url,model,tools,servers,signal){
  const reply=fields=>send({id:msg.id,...fields});
  const text=(status,value)=>reply({status,mime:'text/plain',chunk:Buffer.from(value).toString('base64'),end:true});
  try{
    const body=JSON.parse(msg.body);
    if(msg.request==='/tool')return text(200,await callTool(tools,servers,body,signal));
    if(msg.request!=='/v1/chat/completions')throw Error('Denied endpoint');
    const req={model:model.id};
    for(const k of ['messages','tools','tool_choice','stream','stream_options','temperature','max_tokens','max_completion_tokens','top_p','stop'])if(Object.hasOwn(body,k))req[k]=body[k];
    for(const m of req.messages)if(Array.isArray(m.content))for(const c of m.content){
      if(c.type!=='text'&&!(c.type==='image_url'&&/^data:image\/(jpeg|png|gif|webp);base64,/.test(c.image_url?.url)))throw Error('Only attached images are allowed.');
    }
    const r=await fetch(url+'/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(req),redirect:'error',signal});
    reply({status:r.status,mime:r.headers.get('content-type')||'application/json'});
    for await(const part of r.body)reply({chunk:Buffer.from(part).toString('base64')});
    reply({end:true});
  }catch(e){if(!signal.aborted)text(400,e.message);}
}

export function piWorkspacePrompt(folder,writable){
  const location=writable&&folder
    ? 'Your only allowed write location is '+folder+' and its subfolders. Resolve relative output paths inside that folder.'
    : 'No write location is authorized. Do not create, edit, move or delete files.';
  return 'You are running inside a Docker container. '+location+
    ' Read access never grants write permission. If a requested destination is outside your write permissions, ask the user to select a suitable Write folder in Relay.';
}

export async function dockerPi(agent,config,input,prompt,images,provider,modelId,url,signal){
  if(!agent.piDir)throw Error('Configure Pi provider settings first.');
  if(config.sharedPiMemory)throw Error('Shared host memory is unavailable in isolated Pi.');
  const writable=!!input.writeFolder;
  const folder=input.writeFolder??(input.context?.kind==='folder'?input.context:undefined);
  if((writable||folder)&&(!folder?.path||folder.kind!=='folder'))throw Error('Select a Folder for Pi workspace write.');
  const name='relay-pi-'+crypto.randomUUID();
  const flags=await containerArgs(name,folder?.path,writable,config.internetAccess===true,config.driveRead===true);
  const read=async file=>JSON.parse(await readFile(join(agent.piDir,file+'.json'),'utf8'));
  const model=(await read('models')).providers[provider]?.models.find(m=>m.id===modelId);
  if(!model)throw Error('No matching local Pi model.');
  const servers=(config.cadcraftAccess||config.blenderAccess)?(await read('mcp')).mcpServers:{};
  const tools=permittedTools(config,servers);
  const session=input.session??{ephemeral:true};
  const deadline=agent.timeout?AbortSignal.any([signal,AbortSignal.timeout(agent.timeout)]):signal;
  const run=async(_cmd,args,{onLine})=>{
    const id=session.ephemeral?undefined:args[args.indexOf('--session-id')+1];
    const dir=id&&join(session.dir,'pi-docker');
    const file=id&&join(dir,id+'.jsonl');
    const state=session.id?await readFile(file,'utf8'):undefined;
    const init={drive:!!config.driveRead,hostFolder:folder?.path||(config.driveRead?"C:/":undefined),model,provider,tools:tools.map(({name,description,parameters})=>({name,description,parameters})),
      prompt,system:[input.system,piWorkspacePrompt(folder?.path,writable),
        !windows && folder ? 'The host and container use the same POSIX workspace path. Use it unchanged in commands, tools and replies. Preserve spaces, accents and literal backslashes in filenames.' : '',
        config.driveRead?'Drive C is also mounted read-only. Convert any C:\\ path to /mnt/c/ followed by the remaining path using forward slashes. The drive grant never changes Write folder permissions.':'Reading any host file outside the selected folder is denied except explicit attachments.',folder&&windows?'Windows paths may occur anywhere in chat. For filesystem operations convert any Windows path under the selected folder '+folder.path+' to the corresponding Linux path '+flags[flags.indexOf('--workdir')+1]+' by replacing the folder prefix and converting backslashes to forward slashes. Preserve spaces and quote paths in shell commands. Reject writes outside this folder. Give Windows paths in replies. Preserve literal paths in quoted text, code and file contents unless asked to convert them.':''].filter(Boolean).join('\n'),images:images.map(i=>({ext:i.mime.split('/')[1],data:i.bytes.toString('base64')})),
      writable,network:!!config.internetAccess,commands:!!config.commands,session:state,id};
    for(let attempt=0;;attempt++){
      deadline.throwIfAborted();
      try{await ctl('version','--format','{{.Server.Version}}');break;}
      catch(e){
        if(!windows||attempt>=8)throw Error('Pi needs Docker Engine in Ubuntu. '+e.message);
        await new Promise(resolve=>setTimeout(resolve,750));
      }
    }
    deadline.throwIfAborted();
    const child=spawn(docker,[...prefix,...flags,'relay-pi:1.12.0'],{windowsHide:true,stdio:['pipe','pipe','pipe']});
    const abort=new AbortController();
    const stop=()=>{child.stdin.destroy();child.kill();ctl('rm','-f',name).catch(()=>{});};
    deadline.addEventListener('abort',stop,{once:true});
    const send=obj=>{if(child.stdin.writable)child.stdin.write(JSON.stringify(obj)+'\n');};
    let error='',done,saved;
    child.stderr.on('data',data=>{error=(error+data).slice(-1800);});
    child.stdin.on('error',()=>{});
    try{
      await new Promise((ok,fail)=>{
        child.on('error',fail);
        child.on('close',code=>code===0&&done===0?ok():fail(deadline.reason||Error(error||'Pi container exited early.')));
        createInterface({input:child.stdout}).on('line',line=>{
          try{
            const m=JSON.parse(line);
            if(m.request)serve(m,send,url,model,tools,servers,abort.signal).catch(fail);
            if(m.line)onLine(m.line);
            if(m.session)saved=m.session;
            if(m.done!==undefined){done=m.done;child.stdin.end();}
          }catch(e){fail(e);}
        });
        send(init);
      });
      if(id){
        if(!saved||JSON.parse(saved.split('\n',1)[0]).id!==id)throw Error('Invalid Pi session.');
        await mkdir(dir,{recursive:true});
        const tmp=file+'.'+crypto.randomUUID();
        await writeFile(tmp,saved,{flag:'wx',mode:0o600});await rename(tmp,file);
      }
    }finally{
      abort.abort();deadline.removeEventListener('abort',stop);
      if(child.exitCode===null)stop();
    }
  };
  return piChat(run,'docker',[],{},session,input.notify);
}
