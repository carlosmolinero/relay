// Relay's Antigravity transport uses explicit conversation IDs, never the last global session.
import {readFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';

export async function agySettings(config,writable) {
  const deny=[];
  if(!writable) deny.push('write_file(*)');
  if(!writable || !config.commands) deny.push('command(*)');
  if(!config.urlAccess) deny.push('read_url(*)');
  if(!config.browserAutomation) deny.push('execute_url(*)');
  if(!config.mcpAccess) deny.push('mcp(*)');
  // Never weaken a user deny list if a session override replaces the array.
  let existing;
  try {
    existing=JSON.parse(await readFile(join(homedir(),'.gemini','antigravity-cli','settings.json'),'utf8')).permissions;
  } catch(e) { if(e.code!=='ENOENT') throw Error('Cannot read Antigravity CLI settings. Check settings.json.'); }
  if(existing?.deny && !Array.isArray(existing.deny)) throw Error('Invalid Antigravity deny list.');
  return {permissions:{...existing,deny:[...new Set([...(existing?.deny??[]),...deny])]}};
}

export async function runAntigravity(run,agent,config,input,{cwd,prompt,writable,signal,schema}) {
  const args=['--input-format','stream-json','--output-format','stream-json','--disable-slash-commands'];
  const model=config.model.trim()||agent.model;
  if(model) args.push('--model',model);
  if(config.effort) args.push('--effort',config.effort);
  if(input.session?.id) args.push('--conversation',input.session.id);
  if(schema) args.push('--json-schema',JSON.stringify(schema));
  args.push('--settings',JSON.stringify(await agySettings(config,writable)));
  if(writable && config.commands) args.push('--sandbox');
  if(input.system) prompt='Standing instructions:\n'+input.system+'\n\nCurrent request:\n'+prompt;
  const stdin=JSON.stringify({event:'user',message:{content:prompt}})+'\n';
  let result,conversation,streamed=false;
  const notify=input.notify;
  notify?.({phase:input.session?.id?'Resuming Antigravity session':'Starting Antigravity'});
  await run(agent.command,args,{cwd,signal,timeout:agent.timeout,stdin,onLine(line){
    if(!line.startsWith('{')) return;
    const event=JSON.parse(line);
    if(event.event==='init') conversation=event.conversation_id;
    if(event.event==='result') result=event.result;
    if(event.event!=='step_update') return;
    const step=event.step_update;
    if(step.step_type==='agent_response'){
      if(step.text_delta){streamed=true;notify?.({delta:step.text_delta,itemId:String(step.step_index)});}
    } else if(step.step_type==='thinking' || step.step_type==='reasoning') {
      if(step.state==='ACTIVE') notify?.({thinking:true});
    } else if(step.step_type && step.step_type!=='user_input'){
      notify?.({tool:{id:String(step.step_index),name:step.step_type.replaceAll('_',' '),
        done:step.state==='DONE'||step.state==='ERROR',failed:step.state==='ERROR'}});
    }
  }});
  if(result?.status!=='SUCCESS') throw Error(result?.error?.message||'Antigravity did not complete the request.');
  const id=result.conversation_id||conversation;
  if((conversation && conversation!==id)||(input.session?.id && input.session.id!==id))
    throw Error('Antigravity returned a different conversation. Start a new chat.');
  const response=result.response?.trim();
  if(!response) throw Error('Antigravity returned no reply.');
  const answer=schema ? JSON.parse(response).answer : response;
  if(input.session?.save) await input.session.save(id);
  if(!streamed && !schema) notify?.({delta:response});
  return answer;
}
