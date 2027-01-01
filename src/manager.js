import {agentCategory,types} from './workflow.js';
const $=id=>document.getElementById(id);
const pretty=obj=>JSON.stringify(obj,null,2);
const template={name:'Local model',engine:'llamacpp',model:'local-model',modelPath:'~/Models/model.gguf',port:8095};
const engineTemplate={name:'Local server',driver:'openai-compatible',command:null,port:8095};

let imageTimer, imageRequest=0;
export async function watchPiImage(api,retry=false){
  clearTimeout(imageTimer);
  const request=++imageRequest;
  const banner=$('pi-image-notice');
  let state;
  try {
    state=await api('pi-image',retry?'POST':'GET');
  } catch(error) {
    state={status:'error',message:error.message};
  }
  if(request!==imageRequest) return;
  const active=['checking','building'].includes(state.status);
  const failure=state.status==='error';
  const label=$('pi-image-message');
  const check=$('pi-image-check');
  if(label) label.textContent=state.message || 'Pi Docker is disabled.';
  if(check){
    check.disabled=active;
    check.textContent=failure?'Retry':'Check now';
  }
  banner.hidden=!(active || failure);
  banner.querySelector('span').textContent=failure?'Pi Docker unavailable. See Settings for details.':state.message || '';
  banner.querySelector('button').hidden=!failure;
  banner.querySelector('button').onclick=()=>{banner.hidden=true;};
  if(active) imageTimer=setTimeout(()=>watchPiImage(api),1500);
}

export function installManager({api,escape,beforeOpen,refresh,report,browse}) {
  const dialog=$('node-manager'),body=$('manager-content'),status=$('manager-status');
  let kind,rows,engines,changed,busy;
  const agents=()=>kind==='agents';
  const notice=text=>{status.textContent=text;};
  const action=(id,label,primary=false)=>'<button class="'+(primary?'primary':'secondary')+'-button" data-do="'+id+'">'+label+'</button>';
  async function guard(fn) {
    if (busy) return;
    busy=true;
    try { await fn(); } catch(error) {
      if (dialog.open) notice(error.message);
      else report(error.message);
    } finally {busy=false;}
  }
  const mcp=(action,name,token)=>api('mcp-trust','POST',{action,name,token});
  const tabs=()=>'<div class="manage-toolbar">'+action('agents','Nodes',agents())+
    action('engines','Engines',kind==='engines')+action('trust-list','MCP trust',kind==='trust');
  let review;
  async function trustList() {
    const data=await mcp('list');
    kind='trust';
    review=null;
    rows=data.servers;
    notice(data.warning);
    body.innerHTML=tabs()+'<span></span>'+action('trust-list','Refresh')+action('add-mcp','+ Add MCP server',true)+'</div>'+
      '<p class="manage-note">Relay asks the Codex CLI for its servers using <code>codex mcp list</code>. This can include desktop tools, disabled servers and your own bridges. Relay also keeps saved approvals here so you can revoke them.</p>'+
      '<p class="manage-note">Already configured in Codex? Choose <b>Review</b> beside a local server, then <b>Trust and remember</b>. Approval applies to all Relay workflows using Codex on this computer.</p>'+
      (rows.map(({name,saved,eligible,matched,reason},i)=>'<div class="manage-row" data-row="'+i+'"><div><strong>'+escape(name)+'</strong><small>'+
        (matched?'Trusted by Relay':saved?'Previous approval needs attention':eligible?'Ready for review · No Relay approval':'No Relay approval')+'</small>'+
        (reason?'<small>'+escape(reason)+'</small>':'')+
        '</div>'+(eligible && !matched?action('review','Review',true):'')+(saved?action('revoke','Revoke'):'')+'</div>').join('') ||
        '<p class="manage-note">No configured servers found. Add an installed local server to get started.</p>')+
      '<p class="manage-note">Revoke removes Relay approval. The server stays registered in Codex. Review launch arguments privately because they can contain credentials.</p>';
  }
  function addServer() {
    notice('');
    body.innerHTML='<h3>Add a local MCP server</h3>'+
      '<p class="manage-note">Install the bridge first. Register its launch command with your user account in Codex. Codex may start it in other sessions. Only add software you trust.</p>'+
      '<label class="field">Server name<input id="mcp-name" placeholder="my-bridge" autocomplete="off"></label>'+
      '<label class="field">Executable or command on PATH<span class="browse-row"><input id="mcp-command" placeholder="python3"><button type="button" class="secondary-button" data-do="browse-mcp">Browse</button></span></label>'+
      '<label class="field">Arguments · one per line<textarea id="mcp-args" rows="4" placeholder="/path/to/bridge.py&#10;--stdio"></textarea></label>'+
      '<p class="manage-note">Keep spaces within an argument. Omit shell quotes and credentials. Use the bridge’s own instructions for the arguments. Registration and Relay approval are separate.</p>'+
      '<div class="dialog-actions">'+action('trust-list','Cancel')+action('register-mcp','Register in Codex',true)+'</div>';
    $('mcp-name').focus();
  }
  async function reviewServer(name) {
    const {bridge,token}=await mcp('review',name);
    review={name,token};
    notice('');
    body.innerHTML='<h3>Trust '+escape(name)+' on this computer?</h3>'+
      '<p class="manage-note">All tools on this server can run without further Relay approval, including from imported workflows. They may read or change files and run code with your account permissions.</p>'+
      '<pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+escape(pretty(bridge))+'</pre>'+
      '<p class="manage-note">Check the exact program and arguments. Relay checks launch settings, not the contents of the executable. You can revoke this later.</p>'+
      '<div class="dialog-actions">'+action('trust-list','Cancel')+action('remember','Trust and remember',true)+'</div>';
  }
  async function list(next=kind) {
    kind=next;
    rows=await api('manager?kind='+kind);
    engines=agents()?await api('manager?kind=engines'):rows;
    notice('');
    body.innerHTML=tabs()+
      '<span></span>'+action('import','Import JSON')+action('new',agents()?'+ Add node':'+ Add engine')+'</div>'+
      '<p class="manage-note">'+(agents()?'Local agent and model nodes. Disabling hides a node from the library and keeps its settings.':'Shared launch settings for local language models. Use a separate port for each server.')+'</p>'+
      rows.map(({id,config:c,issue,local,bundled},i)=>{
        const disabled=c?.enabled===false;
        return '<div class="manage-row" data-row="'+i+'"><div><strong>'+escape(c?.name||id)+'</strong><small>'+
          escape([id,agents() && c && agentCategory(c),c?.engine||c?.driver,local?'Local':'Bundled'].filter(Boolean).join(' · '))+'</small>'+
          (issue?'<small class="needs-setup">'+escape(issue)+'</small>':'')+'</div>'+
          (agents() && c?action('toggle',disabled?'Enable':'Disable'):'')+action('edit','Edit')+
          (c?action('copy','Duplicate'):'')+(local?action('reset',bundled?'Reset':'Remove'):'')+'</div>';
      }).join('');
  }
  function editor(id,config,existing=false) {
    notice('');
    body.innerHTML='<div class="manage-toolbar">'+action('back','← Back')+'<strong>'+(existing?'Edit':'Add')+(agents()?' node':' engine')+'</strong><span></span>'+action('export','Export JSON')+'</div>'+
      '<label class="field">Definition ID<input id="definition-id" placeholder="my-model" '+(existing?'readonly':'')+'></label>'+
      '<div id="model-fields"></div><label class="field">Configuration JSON<textarea spellcheck="false" id="definition-json" rows="11"></textarea></label>'+
      '<p class="manage-note">Review commands before saving. Programs run with your account permissions. Exported JSON may include paths or private settings.</p>'+
      '<div class="dialog-actions">'+action('check','Check settings')+action(existing?'save':'create','Save locally',true)+'</div>';
    $('definition-id').value=id;
    const json=$('definition-json');
    json.value=pretty(config);
    function fields() {
      const area=$('model-fields');
      area.replaceChildren();
      let c;
      try { c=JSON.parse(json.value); } catch {return;}
      if (!agents() || !c || typeof c!=='object' || Array.isArray(c)) return;
      const label=document.createElement('label');
      label.className='field';
      label.textContent='Category';
      const category=document.createElement('input');
      category.id='node-category';
      category.maxLength=60;
      category.placeholder=agentCategory({driver:c.driver})+' (default)';
      category.value=typeof c.category==='string'?c.category:'';
      const suggestions=document.createElement('datalist');
      suggestions.id='library-categories';
      const names=new Set(Object.values(types).map(type=>type.group).filter(Boolean));
      for (const row of rows) if (row.config) names.add(agentCategory(row.config));
      for (const name of [...names].sort()) suggestions.append(new Option(name,name));
      category.setAttribute('list',suggestions.id);
      category.oninput=()=>{
        c.category=category.value.trim();
        json.value=pretty(c);
      };
      label.append(category,suggestions);
      area.append(label);
      if (!c.engine) return;
      for (const [key,label] of Object.entries({name:'Node name',engine:'Engine',model:'Model ID',port:'Server port',modelPath:'Model path',visionPath:'Vision projector path'})) {
        const wrap=document.createElement('label');
        wrap.className='field';
        wrap.textContent=label;
        const input=document.createElement(key==='engine'?'select':'input');
        if (key==='engine') for(const id of new Set([...engines.map(e=>e.id),c.engine])) input.add(new Option(id,id));
        if (key==='port') input.type='number';
        input.value=c[key]??'';
        input.oninput=()=>{
          if (!input.value) delete c[key];
          else c[key]=key==='port'?Number(input.value):input.value;
          json.value=pretty(c);
        };
        if (key.endsWith('Path')) {
          const line=document.createElement('span');
          line.className='browse-row';
          const button=document.createElement('button');
          button.type='button';
          button.className='secondary-button';
          button.textContent='Browse';
          button.onclick=event=>{
            event.preventDefault();
            browse(input.value,path=>{input.value=path;input.oninput();});
          };
          line.append(input,button);
          wrap.append(line);
        } else wrap.append(input);
        area.append(wrap);
      }
    }
    json.oninput=fields;
    fields();
    body.scrollTop=0;
  }
  let settingsMode=false;
  async function settings(selected) {
    notice('');
    const [pref,{catalog,bashAvailable,bashEnabled}]=await Promise.all([api('setup-agent'),api('agents')]);
    const options=catalog.filter(t=>t.enabled && !t.problem && ['text-cli','codex','antigravity','claude','strata'].includes(t.driver));
    const unavailable=pref.id && !options.some(o=>o.id===pref.id);
    body.innerHTML='<div class="manage-row"><div><strong>Agent discovery</strong><small>Find a local CLI or supply your own definition.</small></div>'+
      action('discover','Discover agents',true)+'</div>'+
      '<label class="field">Preferred setup agent<select id="setup-choice"><option value="">None selected</option>'+
      options.map(o=>'<option value="'+escape(o.id)+'">'+escape(o.name)+' · '+escape(o.id)+'</option>').join('')+'</select></label>'+
      '<p class="manage-note">Local preference for future setup workflows. This does not change agents in existing projects or grant installation permissions.</p>'+
      '<div class="dialog-actions">'+action('set-preference','Save preference')+'</div>'+
      (catalog.some(a=>a.enabled && a.piDocker)?
        '<div class="manage-row"><div><strong>Pi Docker · automatic updates</strong><small id="pi-image-message" role="status">Checking image…</small></div>'+
        '<button id="pi-image-check" class="secondary-button" data-do="pi-image">Check now</button></div>':'')+
      (bashAvailable ? '<div class="manage-row"><div><strong>Bash execution</strong><small>'+(bashEnabled?'Enabled for all workflows on this computer':'Disabled by default')+'</small></div>'+
      (bashEnabled?action('disable-bash','Disable Bash'):action('review-bash','Enable Bash…'))+'</div>' : '')+
      '<p class="manage-note">© 2026 Carlos Molinero · No warranty · <a href="/disclaimer" target="_blank" rel="noopener">Risk notice</a> · <a href="/LICENSE" target="_blank" rel="noopener">GNU AGPLv3</a> · <a href="/third-party" target="_blank" rel="noopener">Third-party notices</a></p>';
    if($('pi-image-message')) void watchPiImage(api);
    $('setup-choice').value=selected ?? (unavailable?'':pref.id);
    if (unavailable) notice('Previously selected agent '+pref.id+' is unavailable.');
  }
  function chooseAgent() {
    notice('');
    body.innerHTML=action('settings','← Settings')+'<h3 class="discovery-title">Discover agents</h3>'+
      '<p class="manage-note">Choose one agent. Find checks only its configured executable, PATH and common install locations. No commands run, no sign-in details are read and nothing is installed.</p>'+
      [['codex','Codex','Native Codex agent'],['antigravity','Google Antigravity','Native agent · agy'],['claude','Claude Code','Native agent · claude'],['gemini','Gemini CLI','Text CLI · gemini']].map(([id,title,detail])=>
        '<div class="manage-row"><div><strong>'+title+'</strong><small>'+detail+'</small></div>'+action('find-'+id,'Find '+title)+'</div>').join('')+
      '<div class="manage-row"><div><strong>Custom agent</strong><small>Add a trusted JSON definition without searching.</small></div>'+
      action('custom-agent','Write JSON')+action('import','Import JSON')+'</div>';
  }
  async function findAgent(id) {
    const {paths,existing,config}=await api('discover-agent','POST',{id});
    editor(id,{...config,command:paths[0]||config.command,enabled:true},existing);
    $('model-fields').innerHTML='<p class="manage-note">'+escape(config.name)+' · '+
      (paths.length?'Found an executable. Verify the path before saving.':'No executable found. Browse to it or install the CLI separately and retry.')+
      (existing?' Saving updates the existing definition and enables it.':'')+
      (config.driver==='text-cli'?' Uses plain text via stdin and stdout. Native session resume and tool streaming are unavailable.':'')+'</p>'+
      '<label class="field">Executable<span class="browse-row"><input id="agent-path" list="agent-paths"><datalist id="agent-paths">'+
      paths.map(path=>'<option value="'+escape(path)+'"></option>').join('')+'</datalist>'+
      '<button class="secondary-button" type="button" id="browse-agent">Browse</button></span></label>';
    const path=$('agent-path'),json=$('definition-json');
    path.value=paths[0]||config.command;
    path.oninput=()=>{
      try { json.value=pretty({...JSON.parse(json.value),command:path.value});notice(''); }
      catch {notice('Fix the JSON before selecting an executable.');}
    };
    json.oninput=()=>{try {path.value=JSON.parse(json.value)?.command??'';} catch {}};
    $('browse-agent').onclick=e=>{
      e.preventDefault();
      browse(path.value,value=>{path.value=value;path.oninput();});
    };
  }
  async function save(change) {
    if (settingsMode && change.action!=='check') {
      const c=change.config;
      if (!c?.engine && !['codex','antigravity','claude','text-cli','strata'].includes(c?.driver)) throw Error('Choose a text-capable agent for setup.');
      const check=await api('manager','POST',{...change,kind,action:'check'});
      if (!check.ready) throw Error(check.message);
    }
    const result=await api('manager','POST',{kind,...change});
    if (change.action==='check') return notice(result.message);
    changed=true;
    if (settingsMode) {
      await settings(change.id);
      notice('Saved '+change.id+'. Choose Save preference to make this your setup agent.');
      return;
    }
    await list();
    notice('Updated '+change.id+'. Select Done to return to the workflow.');
  }
  body.onclick=e=>guard(async()=>{
    const op=e.target.closest('[data-do]')?.dataset.do;
    if (!op) return;
    const row=rows[e.target.closest('[data-row]')?.dataset.row];
    if (op==='settings') return settings();
    if (op==='pi-image') return watchPiImage(api,true);
    if (op==='review-bash') {
      notice('');
      body.innerHTML='<h3>Allow Bash execution?</h3>'+
        '<p>Bash nodes can execute scripts, read private data, and modify or delete files, including system files your account can access.</p>'+
        '<p>This permission applies to all Relay workflows on this computer, including imported projects. Review scripts before running them. You can revoke permission in Settings.</p>'+
        '<label class="field">Type ENABLE BASH to accept this risk<input id="bash-consent" autocomplete="off" spellcheck="false"></label>'+
        '<div class="dialog-actions">'+action('settings','Cancel')+action('accept-bash','Accept and enable Bash',true)+'</div>';
      $('bash-consent').focus();
      return;
    }
    if (op==='accept-bash' || op==='disable-bash') {
      const enabled=op==='accept-bash';
      await api('bash-permission','POST',{enabled,confirmation:enabled?$('bash-consent').value:''});
      changed=true;
      await settings();
      notice(enabled?'Bash enabled. Review scripts before running.':'Bash disabled.');
      return;
    }
    if (op==='discover') return chooseAgent();
    if (op.startsWith('find-')) return findAgent(op.slice(5));
    if (op==='custom-agent') return editor('',{name:'My agent',driver:'text-cli',command:'my-agent',args:[]});
    if (op==='set-preference') {
      await api('setup-agent','POST',{id:$('setup-choice').value});
      notice('Setup agent preference saved on this computer.');
      return;
    }
    if (op==='trust-list') return trustList();
    if (op==='add-mcp') return addServer();
    if (op==='browse-mcp') return browse($('mcp-command').value,path=>{$('mcp-command').value=path;});
    if (op==='register-mcp') {
      const name=$('mcp-name').value.trim(),command=$('mcp-command').value.trim();
      const args=$('mcp-args').value.split('\n').filter(line=>line.length);
      if (!name || !command) return notice('Enter a server name and executable.');
      if (!confirm('Register '+name+' for your Codex account, including sessions outside Relay? Codex may run this program.\n\n'+pretty({command,args}))) return;
      await api('mcp-trust','POST',{action:'add',name,command,args});
      await trustList();
      const added=rows.find(r=>r.name===name);
      if (added?.eligible) return reviewServer(name);
      notice(added?.reason || 'Registered in Codex. Refresh to see the new server.');
      return;
    }
    if (op==='review') return reviewServer(row.name);
    if (op==='remember' || op==='revoke') {
      const name=op==='remember'?review.name:row.name;
      if (op==='revoke' && !confirm('Revoke Relay auto-approval for '+name+'?')) return;
      await mcp(op==='remember'?'trust':'revoke',name,review?.token);
      changed=true;
      await trustList();
      notice((op==='remember'?'Trusted ':'Revoked Relay approval for ')+name+'.');
      return;
    }
    if (op==='back') return settingsMode ? chooseAgent() : list();
    if (op==='agents'||op==='engines') return list(op);
    if (op==='new') return editor('',agents()?template:engineTemplate);
    if (op==='import') {
      const picker=document.createElement('input');
      picker.type='file';picker.accept='.json';
      picker.onchange=()=>guard(async()=>{
        const file=picker.files[0];
        if (file) editor(file.name.replace(/\.json$/i,''),JSON.parse(await file.text()));
      });
      return picker.click();
    }
    if (op==='edit') return editor(row.id,row.config??{},true);
    if (op==='copy') return editor(row.id+'-copy',{...row.config,name:row.config.name+' copy'});
    if (op==='toggle') return save({action:'save',id:row.id,config:{...row.config,enabled:row.config.enabled===false}});
    if (op==='reset') {
      if (confirm((row.bundled?'Reset local overrides for ':'Remove the local definition for ')+row.id+'? Workflows and model files are kept.')) return save({action:op,id:row.id});
      return;
    }
    const id=$('definition-id').value.trim(),config=JSON.parse($('definition-json').value);
    if (op==='export') {
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([pretty(config)],{type:'application/json'}));
      link.download=(id||'definition')+'.json';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),1000);
      return;
    }
    await save({action:op,id,config});
  });
  $('settings-button').onclick=()=>guard(async()=>{
    await beforeOpen();
    settingsMode=true;
    kind='agents';rows=[];changed=false;
    $('manager-title').textContent='Settings';
    engines=await api('manager?kind=engines');
    await settings();
    dialog.showModal();
  });
  $('manage-nodes').onclick=()=>guard(async()=>{
    settingsMode=false;
    $('manager-title').textContent='Node Manager';
    await beforeOpen();
    changed=false;
    await list('agents');
    dialog.showModal();
  });
  $('manager-close').onclick=()=>guard(async()=>{
    if (changed) await refresh();
    dialog.close();
  });
  dialog.oncancel=e=>{e.preventDefault();$('manager-close').click();};
}
