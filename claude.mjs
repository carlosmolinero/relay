// Explicit tools and session IDs only. Never continue the user's latest CLI chat.
export async function runClaude(run,agent,config,input,{cwd,prompt,writable,signal,schema}) {
  const args=['-p','--verbose','--output-format','stream-json','--include-partial-messages',
    '--disable-slash-commands','--permission-mode','dontAsk','--setting-sources','user',
    '--strict-mcp-config','--no-chrome'];
  const tools=['Read','Glob','Grep'];
  const allow=[...tools];
  if(writable) {
    tools.push('Write','Edit');
    allow.push('Write(./**)','Edit(./**)');
    if(config.commands) { tools.push('Bash'); allow.push('Bash'); }
  }
  if(config.urlAccess) { tools.push('WebFetch'); allow.push('WebFetch'); }
  if(config.webSearch==='live') { tools.push('WebSearch'); allow.push('WebSearch'); }
  const mcpServers={};
  for(const [name,server] of Object.entries(agent.trustedMcpServers??{})) {
    if(!(agent.browserServers?.includes(name)?config.browserAutomation:config.mcpAccess)) continue;
    mcpServers[name]={command:server.command,args:server.args};
    allow.push('mcp__'+name);
  }
  if(Object.keys(mcpServers).length) args.push('--mcp-config',JSON.stringify({mcpServers}));
  args.push('--tools',tools.join(','),'--allowedTools',allow.join(','));
  const model=config.model?.trim()||agent.model;
  if(model) args.push('--model',model);
  if(config.effort && config.effort!=='none') args.push('--effort',config.effort);
  if(input.system) args.push('--append-system-prompt',input.system);
  if(input.session?.id) args.push('--resume',input.session.id);
  else if(!input.session?.save) args.push('--no-session-persistence');
  if(schema) args.push('--json-schema',JSON.stringify(schema));
  const notify=input.notify;
  let result,sessionId,itemId,streamed=false;
  notify?.({phase:input.session?.id?'Resuming Claude Code':'Starting Claude Code'});
  try {
    await run(agent.command,args,{cwd,signal,timeout:agent.timeout,stdin:prompt+'\n',onLine(line){
      if(!line.startsWith('{')) return;
      const msg=JSON.parse(line);
      if(msg.type==='system' && msg.subtype==='init') sessionId=msg.session_id;
      if(msg.type==='result') result=msg;
      if(msg.parent_tool_use_id) return;
      if(msg.type==='user' && Array.isArray(msg.message?.content)) {
        for(const block of msg.message.content) if(block.type==='tool_result')
          notify?.({tool:{id:block.tool_use_id,done:true,failed:!!block.is_error}});
      }
      const e=msg.event;
      if(msg.type!=='stream_event' || !e) return;
      if(e.type==='message_start') itemId=e.message?.id;
      if(e.content_block?.type==='tool_use') notify?.({tool:{id:e.content_block.id,name:e.content_block.name}});
      if(e.delta?.type==='thinking_delta') notify?.({thinking:true});
      if(!schema && e.delta?.type==='text_delta' && e.delta.text) {
        streamed=true;
        notify?.({delta:e.delta.text,itemId});
      }
    }});
  } catch(error) {
    if(!result?.is_error) throw error;
  }
  if(result?.is_error || result?.subtype!=='success') throw Error(result?.result||result?.errors?.join(' ')||'Claude Code failed. Check CLI sign-in and permissions.');
  const id=result.session_id||sessionId;
  if((sessionId && sessionId!==id)||(input.session?.id && input.session.id!==id))
    throw Error('Claude Code returned a different session. Start a new chat.');
  const answer=schema ? result.structured_output?.answer : result.result?.trim();
  if(typeof answer!=='string' || !answer) throw Error('Claude Code returned no usable reply.');
  if(input.session?.save) await input.session.save(id);
  if(!streamed && !schema) notify?.({delta:answer});
  return answer;
}
