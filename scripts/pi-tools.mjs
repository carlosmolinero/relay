import path from 'node:path';
export default function(pi) {
  pi.on('tool_call',event=>{
    if(!['read','write','edit','ls','find','grep'].includes(event.toolName))return;
    const host=process.env.RELAY_FOLDER;
    const deny={block:true,reason:'Outside the selected Relay folder.'};
    if(!host)return deny;
    const p=event.input.path||'.';
    if(typeof p!=='string')return deny;
    // The container always runs Linux. Only a Windows host supplies a drive-rooted workspace.
    const windows=/^[a-z]:[\\/]/i.test(host);
    const drive=windows && process.env.RELAY_DRIVE==='1'&&!['edit','write'].includes(event.toolName);
    let local=p;
    if(windows && /^[a-z]:/i.test(p)){
      if(!/^[a-z]:[\\/]/i.test(p)||!path.win32.isAbsolute(host)||p.slice(2).includes(':'))return deny;
      local=drive&&/^c:/i.test(p)?'/mnt/c/'+path.win32.normalize(p).slice(3):path.win32.relative(host,p);
      if(!local.startsWith('/mnt/c/')&&path.win32.isAbsolute(local))return deny;
    }
    const root=path.posix.resolve(process.cwd()),abs=path.posix.resolve(root,windows?local.replaceAll('\\','/'):local);
    if(abs!==root&&!abs.startsWith(root+'/')&&!(drive&&(abs==='/mnt/c'||abs.startsWith('/mnt/c/'))))return deny;
    event.input.path=abs;
  });
  if(process.env.RELAY_NETWORK==='1')pi.registerTool({
    name:'fetch_url',label:'Fetch URL',description:'Read an HTTP or HTTPS URL from the container.',
    parameters:{type:'object',properties:{url:{type:'string'}},required:['url']},
    async execute(id,{url},signal){
      if(!/^https?:\/\//i.test(url))throw Error('HTTP(S) URLs only');
      const r=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(20000)])});
      return {content:[{type:'text',text:(await r.text()).slice(0,32000)}],details:{}};
    }
  });

  for (const tool of JSON.parse(process.env.RELAY_TOOLS)) {
    pi.registerTool({...tool,label:tool.name,async execute(id,args,signal) {
      const r=await fetch(process.env.RELAY_URL+'/tool',{method:'POST',body:JSON.stringify({name:tool.name,args}),signal});
      const text=await r.text();
      if (!r.ok) throw Error(text);
      return {content:[{type:'text',text}],details:{}};
    }});
  }
}
