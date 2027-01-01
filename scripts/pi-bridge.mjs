import {createServer} from 'node:http';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
const send=data=>process.stdout.write(JSON.stringify(data)+'\n');
const pending=new Map();
const http=createServer(async(req,res)=>{
  if(req.method!=='POST'||!['/tool','/v1/chat/completions'].includes(req.url))return res.writeHead(403).end();
  const id=crypto.randomUUID(),chunks=[];
  for await(const chunk of req)chunks.push(chunk);
  pending.set(id,res);
  send({request:req.url,id,body:Buffer.concat(chunks).toString()});
});
async function start({drive,hostFolder,model,provider,tools,images,session,id,prompt,system,writable,commands,network}){
  http.listen(0,'127.0.0.1');await once(http,'listening');
  const url='http://127.0.0.1:'+http.address().port;
  for(const name of ['agent','home','sessions'])fs.mkdirSync('/tmp/'+name);
  fs.writeFileSync('/tmp/agent/models.json',JSON.stringify({providers:{[provider]:{baseUrl:url+'/v1',api:'openai-completions',apiKey:'local',models:[model]}}}));
  if(session)fs.writeFileSync('/tmp/sessions/'+id+'.jsonl',session);
  const allow=['read','ls','find','grep',...(writable?['edit','write']:[]),...(commands?['bash']:[]),...(network?['fetch_url']:[]),...tools.map(t=>t.name)];
  const args=['--print','--mode','json','--no-approve','--no-mcp','--no-context-files','--no-extensions','--no-skills','--no-themes','--no-prompt-templates',
    '--extension','/opt/pi-tools.mjs','--tools',allow.join(','),'--provider',provider,'--model',model.id,
    ...(id?['--session-dir','/tmp/sessions','--session-id',id]:['--no-session']),
    '--append-system-prompt','Your only host workspace is '+(hostFolder||'none')+'. Use full host paths in file tools and responses. The equivalent Linux path for commands is '+process.cwd()+' ('+(writable?'writable':'read-only')+'). Network '+(network?'enabled':'disabled')+'. Only use available tools. '+system];
  for(const [i,image] of images.entries()){
    const file='/tmp/image-'+i+'.'+image.ext;
    fs.writeFileSync(file,Buffer.from(image.data,'base64'));args.push('@'+file);
  }
  const pi=spawn('/opt/pi/pi',args,{env:{...process.env,RELAY_DRIVE:drive?"1":"0",RELAY_FOLDER:hostFolder||"",RELAY_NETWORK:network?"1":"0",RELAY_TOOLS:JSON.stringify(tools),RELAY_URL:url},stdio:['pipe','pipe','inherit']});
  createInterface({input:pi.stdout}).on('line',line=>send({line}));
  pi.stdin.end(prompt);
  const [code]=await once(pi,'close');
  if(id&&code===0){
    const files=fs.readdirSync('/tmp/sessions').filter(f=>f.endsWith('.jsonl'));
    if(files.length!==1)throw Error('Unexpected Pi session count: '+files.length);
    const file='/tmp/sessions/'+files[0];
    if(!fs.lstatSync(file).isFile())throw Error('Invalid session file');
    send({session:fs.readFileSync(file,'utf8')});
  }
  send({done:code??1});http.close();process.stdin.pause();
}
let started=false;
const lines=createInterface({input:process.stdin});
lines.on('close',()=>process.exit());
lines.on('line',line=>{
  const msg=JSON.parse(line);
  if(!started){started=true;start(msg).catch(e=>{console.error(e.message);process.exit(1)});return;}
  const res=pending.get(msg.id);
  if(!res)return;
  if(msg.status)res.writeHead(msg.status,{'content-type':msg.mime});
  if(msg.chunk)res.write(Buffer.from(msg.chunk,'base64'));
  if(msg.end){res.end();pending.delete(msg.id);}
});
