import {cleanMarkdown} from './chat-format.js';

const gates = {
  and: 'True when both inputs are true.',
  or: 'True when either or both inputs are true.',
  xor: 'True when exactly one input is true.',
  nor: 'True when both inputs are false.',
  not: 'Invert a condition.',
};

export function isGate(type) {
  return type==='compare' || Object.hasOwn(gates, type);
}

export const types = {
  quota: {
    name:'Agent Quota',group:'Logic',icon:'layers',color:'blue',
    description:'Check remaining subscription limits.',
    help:'Run to refresh. Remaining is a percentage from 0 to 100. Available tests the minimum. Known is false when usage is unavailable. Full JSON includes all reported windows.',
    defaults:{provider:'codex',period:'lowest',minimum:'5'}
  },
  compare: {
    name:'Compare',group:'Logic',icon:'relay',color:'violet',
    description:'Compare two values and return true or false.',
    help:'Connect A and B or set their values here. Wires override manual values. Use ISO dates. Connect the result to Only if, gates or Preview.',
    defaults:{a:'',b:'5',operator:'>=',mode:'auto'}
  },
  ...Object.fromEntries(Object.entries(gates).map(([type, description]) => [type, {
    enabled: type !== 'nor', // Keep legacy projects readable.
    name: type.toUpperCase(), group: 'Logic', icon: 'relay', color: 'violet', description,
    help: description + ' Connect Branch outputs, other gates or true/false, yes/no or 1/0 values. A selected branch counts as true. Wire the result to Collect’s Only if input or Preview.',
    defaults: {},
  }])),
  text: {
    name: 'Text input', group: 'Inputs', icon: 'text', color: 'blue',
    description: 'Supply a text value.',
    help: 'Double-click to edit on the canvas. Use Add input to insert numbered variables such as $input_01.',
    defaults: { text: '', values: {} },
  },
  bash: {
    enabled:false,
    name:'Bash', group:'Tools', icon:'terminal', color:'peach',
    description:'Run a script and return stdout.',
    help:'Runs locally in the Relay directory with your account permissions. Review shared scripts before running. Connected text is passed literally on stdin. Use cat to read it, or pipe it through a command like tr. The output is stdout.',
    timeoutSeconds:600,
    defaults:{script:'cat',timeoutSeconds:''},
  },
  chat: {
    name:'Chat Input', group:'Chat', icon:'chat', color:'blue',
    description:'Receive typed or external text.',
    help:'Connect Text to Message on Run for the opening request. Connect Whisper to External text for recordings. Typed replies bypass both inputs.',
    defaults:{runMessage:''},
  },
  memory: {
    name:'Conversation History', group:'Chat', icon:'layers', color:'violet',
    description:'Include recent conversation.',
    help:'Connect Chat Input to Message, then wire this output to Prompt. Optional system instructions here act as a fallback for agents without their own instructions.',
    defaults:{limit:'20'},
  },
  ask: {
    name:'Ask User', group:'Chat', icon:'chat', color:'violet',
    description:'Pause for a reply in Chat.',
    help:'Supply a question or enter one below. Your reply becomes the output. Connect Branch to act on a specific answer.',
    defaults:{question:'How should I proceed?'},
  },
  reply: {
    name:'Chat Output', group:'Chat', icon:'chat', color:'teal',
    description:'Display a result in Chat.',
    help:'Return a model or tool result to the conversation. Use multiple outputs for different branches.',
    defaults:{},
  },
  playback: {
    name:'Play Audio', group:'Outputs', icon:'play', color:'blue',
    description:'Play a WAV file in Relay.',
    help:'Connect Piper TTS or a WAV file. Playback starts after the run. Use the controls to pause or replay.',
    defaults:{},
  },
  microphone: {
    name: 'Microphone', group: 'Inputs', icon: 'microphone', color: 'mint',
    description: 'Record audio for Whisper.',
    help: 'Record switches to Stop. Stop saves the take and runs connected steps, including Whisper. Recordings stay in .relay/recordings. Each take replaces this microphone’s previous recording.',
    defaults: {path:''},
  },
  file: {
    name: 'File', group: 'Inputs', icon: 'file', color: 'mint',
    description: 'Reference a local file.',
    help: 'Connect Path to override the picker. Connect a Folder to resolve filenames inside it. Outputs the absolute file path as plain text. Choose Read as text to output the file contents instead.',
    defaults: { path: '', mode: 'path' },
  },
  folder: {
    name: 'Folder', group: 'Inputs', icon: 'folder', color: 'mint',
    description: 'Reference a local folder.',
    help: 'Connect to an agent’s Context port to provide a working folder or to a prompt to insert its path.',
    defaults: { path: '' },
  },
  combine: {
    enabled:false, // Legacy graphs only.
    name: 'Combine text', group: 'Inputs', icon: 'braces', color: 'violet',
    description: 'Replace $input in text.',
    help: 'Connect text containing $input to Template. Connect the text to insert to Replacement. The result updates as you type.',
    defaults: {},
  },
  cleanMarkdown: {
    name: 'Clean Markdown', group: 'Inputs', icon: 'paragraphs', color: 'violet',
    description: 'Turn formatted Markdown into plain text.',
    help: 'Connect an agent reply to Value and send the cleaned text to a speech model. Keep Chat Output connected directly to the agent for rich formatting.',
    defaults: {},
  },
  join: {
    name: 'Join text', group: 'Inputs', icon: 'paragraphs', color: 'violet',
    description: 'Append a new paragraph.',
    help: 'Connect text in order. Add inputs in the Inspector to join more paragraphs with one blank line between them.',
    defaults: { inputCount: 2 },
  },
  foreach: {
    name: 'For Each', group: 'Logic', icon: 'workflow', color: 'violet',
    description: 'Repeat a path for each JSON item.',
    help: 'Connect an array or JSON text. Nodes downstream repeat until Collect. Item is the full value, Index starts at 0. Add fields by name or dotted path.',
    defaults: { arrayPath: '', fields: [], execution: 'sequential', onError: 'stop' },
  },
  collect: {
    name: 'Collect', group: 'Logic', icon: 'layers', color: 'teal',
    description: 'Gather loop results into an array.',
    help: 'Connect the result to Value. Connect a Branch or logic gate to Only if to filter values.',
    defaults: {},
  },
  ifElse: {
    name:'If / Else',group:'Logic',icon:'relay',color:'violet',
    description:'Route a value through the first true condition.',
    help:'Check conditions from top to bottom. Else runs when all are false. Connect Value to pass data through the selected output, or leave it empty to send true. Only if and logic gates use the selected route.',
    defaults:{routes:['','']}
  },
  branch: {
    name: 'Branch', group: 'Logic', icon: 'relay', color: 'violet',
    description: 'Route a response to one output.',
    help: 'Connect a response to Value. Only the matching output runs. Each output passes the response along. Matching is case-sensitive.',
    defaults: { responses: ['YES', 'NO'] },
  },
  stopStrata: {
    name:'Stop Strata', group:'Logic', icon:'layers', color:'violet',
    description:'Free the local model memory and pass the result on.',
    help:'Connect Value after the last Strata request. Stops only a server Relay kept running. External servers are left alone. A later Strata request starts it again.',
    defaults:{launcher:''},
  },
  preview: {
    name: 'Preview', group: 'Outputs', icon: 'eye', color: 'teal',
    description: 'Inspect the rendered output.',
    help: 'Shows the latest result on the canvas. You can also inspect it in the execution log.',
    defaults: {},
  },
  save: {
    name: 'Save result', group: 'Outputs', icon: 'save', color: 'teal',
    description: 'Write a result to disk.',
    help: 'Saves a text, image, or data result. Connect a Folder node or choose a destination below.',
    defaults: { path: '.', filename: 'result' },
  },
};

export function agentCategory(agent) {
  return (typeof agent.category==='string' && agent.category.trim()) || (['audio-cli','tts-cli'].includes(agent.driver) ? 'Audio models' :
    ['image-cli','moss'].includes(agent.driver) ? 'Image models' : 'Agents');
}

export function libraryCategories(entries) {
  const preferred=['Image models','Audio models','Chat','Inputs','Agents','Tools','Logic','Outputs'];
  const groups=new Set(entries.map(([,type])=>type.group).filter(Boolean));
  const custom=[...groups].filter(group=>!preferred.includes(group)).sort((a,b)=>a.localeCompare(b));
  return [...preferred.slice(0,2),...custom,...preferred.slice(2)].filter(group=>groups.has(group));
}

export function registerAgents(catalog) {
  for (const agent of catalog) {
    const image = ['image-cli', 'moss'].includes(agent.driver);
    const defaults = image ? { width: agent.width, height: agent.height, seed: '' } : { model: '' };
    if (agent.driver === 'audio-cli') Object.assign(defaults, {language:'', task:'transcribe', format:'text'});
    if (['strata','codex','antigravity','claude'].includes(agent.driver)) defaults.reuseSession = false;
    defaults.timeoutSeconds = '';
    if (['moss', 'strata'].includes(agent.driver)) defaults.startupTimeoutSeconds = '';
    if (['claude','antigravity'].includes(agent.driver)) Object.assign(defaults, {reuseSession:true, sandbox:'read-only', outputType:'text', effort:'', commands:false, urlAccess:false, browserAutomation:false, mcpAccess:false});
    if (agent.driver === 'claude') Object.assign(defaults,{reuseSession:false,webSearch:'disabled'});
    if (agent.driver === 'codex') Object.assign(defaults, { sandbox: 'read-only', outputType: 'text', webSearch: 'cached', internetAccess: false, browserAutomation: false });
    if (agent.driver === 'strata') Object.assign(defaults, { launcher: agent.launcher, mode: agent.mode, sharedPiMemory:false, isolatedPi:!!agent.piDocker, commands:false, internetAccess:false, cadcraftAccess:false, blenderAccess:true, driveRead:false });
    types[agent.id] = {
      ...agent, defaults, group: agentCategory(agent),
      icon: agent.driver === 'tts-cli' ? 'play' : agent.driver === 'audio-cli' ? 'microphone' : image ? 'image' : agent.driver === 'codex' ? 'terminal' : 'layers',
      color: agent.driver === 'codex' ? 'blue' : agent.driver === 'moss' ? 'peach' : 'violet',
    };
  }
}

export function variables(template) {
  return [...new Set(template.match(/\$input_(?:0[1-9]|[1-9]\d)\b/g) ?? [])]
    .map(token => token.slice(1)).sort();
}

export function inputs(node) {
  if (node.missingInputs) return node.missingInputs;
  if (node.type==='ifElse') return node.config.routes.map((_,i)=>i===node.config.routes.length-1?'value':'if_'+i);
  if (isGate(node.type)) return node.type === 'not' ? ['a'] : ['a','b'];
  switch (types[node.type]?.driver ?? node.type) {
    case 'bash': return ['stdin'];
    case 'chat': return ['external','runMessage'];
    case 'memory': return ['message','system'];
    case 'ask': return ['question'];
    case 'reply': return ['value'];
    case 'tts-cli': return ['prompt'];
    case 'playback':
    case 'audio-cli': return ['audio'];
    case 'text': return variables(node.config.text);
    case 'combine': return ['template', 'replacement'];
    case 'join': {
      const count=node.config?.inputCount ?? 2;
      if (!Number.isInteger(count) || count<2 || count>99) throw Error('Join text requires 2–99 inputs.');
      return ['first','second',...Array.from({length:count-2},(_,i)=>'paragraph_'+(i+3))];
    }
    case 'file': return ['path', 'folder'];
    case 'collect': return ['value', 'onlyIf'];
    case 'foreach':
    case 'branch':
    case 'cleanMarkdown':
    case 'stopStrata':
    case 'preview': return ['value'];
    case 'claude':
    case 'antigravity':
    case 'codex': return ['prompt', 'context', 'system', 'writeFolder'];
    case 'text-cli':
    case 'strata': return node.config?.mode==='pi' || node.config?.isolatedPi ? ['prompt','context','system','writeFolder'] : ['prompt','context','system'];
    case 'image-cli':
    case 'moss': return ['prompt', 'width', 'height', 'seed'];
    case 'save': return ['value', 'folder'];
    default: return [];
  }
}

export function portLabel(port) {
  if (port === 'runMessage') return 'Message on Run';
  if (['external','message','system','question'].includes(port)) return {external:'External text', message:'Message',system:'System instructions',question:'Question'}[port];
  if (port === 'a' || port === 'b') return port.toUpperCase();
  if (port === 'audio') return 'Audio';
  if (port === 'start') return 'Input';
  if (port === 'condition') return 'Only if';
  if (port === 'onlyIf') return 'Only if';
  if (port === 'path') return 'Path';
  if (port.startsWith('paragraph_')) return 'Input '+port.slice(10);
  if (port === 'first') return 'First';
  if (port === 'second') return 'Second';
  if (port === 'writeFolder') return 'Write folder';
  if (port === 'template') return 'Template';
  if (port === 'replacement') return 'Replacement';
  if (port.startsWith('input_')) return '$' + port;
  return { prompt: 'Prompt', context: 'Context', value: 'Value', result: 'Output', width: 'Width', height: 'Height', seed: 'Seed', folder: 'Folder' }[port] ?? port;
}

export function hasOutput(node) {
  return !['preview','reply','playback'].includes(node.type);
}

export function isComputedText(node) {
  return node.type === 'cleanMarkdown' || node.type === 'combine' || node.type === 'join';
}

export function nodeWidth(node) {
  if (node.type === 'memory') return 210;
  if (node.type === 'playback') return 310;
  if (['compare','quota'].includes(node.type)) return 238;
  if (['ifElse','foreach','branch'].includes(node.type) || isComputedText(node)) return 248;
  if (node.type === 'microphone' || node.type === 'text') return 230;
  if (node.type === 'preview') return 248;
  return 172;
}

export function nodeHeight(node) {
  if (node.type==='quota') return 210;
  if (node.type==='compare') return 145;
  if (node.missingInputs) return 94+22*node.missingInputs.length;
  if (node.type === 'bash') return 126;
  if (node.type === 'playback') return 128;
  if (node.type === 'memory') return 144;
  if (node.type === 'chat') return 145;
  if (node.type === 'ask') return 119;
  if (node.type === 'microphone') return 150;
  if (isGate(node.type)) return node.type === 'not' ? 100 : 126;
  if (['antigravity','claude','codex'].includes(types[node.type]?.driver)) return 207;
  if (supportsChoices(node.type)) return node.config.mode === 'pi' ? 234 : node.config.isolatedPi ? 180 : 157;
  if (node.type === 'file' || node.type === 'collect') return 144;
  if (node.type === 'foreach') return 76 + 28 * loopPorts(node).length;
  if (node.type==='ifElse') return 76+28*node.config.routes.length;
  if (node.type === 'branch') return 76 + 28 * node.config.responses.length;
  if (node.type==='join') return 252+26*(inputs(node).length-2);
  if (isComputedText(node)) return 252;
  if (node.type === 'text') return Math.max(176, 24 + inputs(node).length * 20);
  if (node.type === 'preview') return 306;
  return Math.max(94, 24 + inputs(node).length * 20);
}

export function exampleWorkflow() {
  const nodes = [
    { id: 'brief', type: 'text', name: 'Project brief', x: 0, y: 0, config: { text: 'Relay is a visual workspace for chaining AI agents, prompts, and local files.' } },
    { id: 'tone', type: 'text', name: 'Writing tone', x: 0, y: 202, config: { text: 'Friendly and direct' } },
    { id: 'folder', type: 'folder', name: 'Project folder', x: 0, y: 404, config: { path: '.' } },
    { id: 'prompt', type: 'text', name: 'Draft a summary', x: 350, y: 202, config: {
      text: 'Write a two-sentence summary of this project.\n\nBrief: $input_01\nTone: $input_02\nProject folder: $input_03',
      values: {},
    } },
    { id: 'preview', type: 'preview', name: 'Review prompt', x: 650, y: 137, config: {} },
  ];
  const edges = [
    ['brief', 'prompt', 'input_01'], ['tone', 'prompt', 'input_02'],
    ['folder', 'prompt', 'input_03'], ['prompt', 'preview', 'value'],
  ].map(([source, target, input], index) => ({ id: 'edge-' + index, source, target, input }));
  return {
    name: 'Draft with context',
    description: 'Combine reusable prompts, local files, and AI agents.',
    nodes: nodes.map(node => ({ ...node, isInput: false })),
    edges,
    groups: [],
  };
}

// Read connected data on each test, stopping before any action outside the box.
export function groupPlan(project, group) {
  const required = new Set(group.nodeIds);
  const external = new Set();
  const nodes = new Map(project.nodes.map(node => [node.id, node]));
  for (const id of required) {
    const node = nodes.get(id);
    if (!group.nodeIds.includes(id) && !isGate(node.type) && !isComputedText(node) && !['ifElse','quota','text', 'microphone', 'file', 'folder', 'foreach', 'branch'].includes(node.type)) {
      external.add(id);
      continue;
    }
    for (const edge of project.edges) {
      if (edge.target === id) required.add(edge.source);
    }
  }
  return { required, external };
}

export function isControl(edge) {
  return edge.input === 'start' || edge.input === 'condition';
}

export function connectionError(workflow, source, target, input, output) {
  const quotaBoolean=[1,4].includes(output) && workflow.nodes.some(n=>n.id===source && n.type==='quota');
  if (input === 'condition') {
    const node = workflow.nodes.find(n => n.id === source);
    if (!node || (!quotaBoolean && !isGate(node.type) && !['branch','ifElse'].includes(node.type))) return 'Connect a Branch or logic gate to Only if.';
    if (!workflow.groups.some(g => g.id === target)) return 'Choose a sub-workflow.';
    if (workflow.edges.some(e => e.input === input && e.target === target)) return 'Only if is already connected.';
    return orderError(workflow, {source,target,input});
  }
  if (input === 'start') {
    if (!workflow.groups.some(g => g.id === source) || !workflow.groups.some(g => g.id === target)) return 'Connect Done to a sub-workflow Input port.';
    if (workflow.edges.some(e => e.input === 'start' && e.target === target)) return 'Input is already connected.';
    return orderError(workflow, {source,target,input});
  }
  const from = workflow.nodes.find(node => node.id === source);
  const to = workflow.nodes.find(node => node.id === target);
  if (!from || !to || !hasOutput(from) || !inputs(to).includes(input)) return 'Connect an output to a node input.';
  if (input === 'onlyIf' && !quotaBoolean && !['branch','ifElse'].includes(from.type) && !isGate(from.type)) return 'Connect a Branch or logic gate to Only if.';
  if (input === 'writeFolder' && from.type !== 'folder') return 'Connect a Folder node to Write folder.';
  const existing = workflow.edges.find(edge => edge.target === target && edge.input === input);
  if (existing?.source === source) return 'These ports are already connected.';
  if (existing) return 'This input already has a connection. Select the connection to remove it first.';

  const pending = [target];
  const visited = new Set();
  while (pending.length) {
    const id = pending.pop();
    if (id === source) return 'This connection would create a loop.';
    if (visited.has(id)) continue;
    visited.add(id);
    for (const edge of workflow.edges) {
      if (edge.source === id) pending.push(edge.target);
    }
  }
  return workflow.edges.some(isControl) ? orderError(workflow, {source,target,input}) : '';
}

// Edit a candidate graph first. Loading a project still rejects duplicate wires.
export function planConnection(project, next, moving) {
  const edges=project.edges.filter(e=>e.id!==moving?.id &&
    !(e.target===next.target && e.input===next.input));
  const error=connectionError({...project,edges},next.source,next.target,next.input,next.output);
  if (error) return {error};
  if (edges.length>=1000) return {error:'This project has reached its connection limit.'};
  return {edges:[...edges,next]};
}

export function insertOnWire(project, edge, node, newId) {
  if (!edge || isControl(edge) || project.edges.length>=1000 ||
      edge.source===node.id || edge.target===node.id || !hasOutput(node) ||
      ['ifElse','branch','foreach'].includes(node.type) || types[node.type]?.enabled===false ||
      types[node.type]?.missing) return;
  const source=project.nodes.find(n=>n.id===edge.source);
  const target=project.nodes.find(n=>n.id===edge.target);
  if (!source || !target) return;
  const free=inputs(node).filter(port=>!project.edges.some(e=>e.target===node.id && e.input===port));
  // Never pick a secondary setting (system instructions, write access, etc.)
  // just because the main input is already wired.
  const ordered=['join','text'].includes(node.type) || isGate(node.type);
  const primary=ordered ? free[0] : inputs(node)[0];
  if (!free.includes(primary)) return;
  const accepts=(from,to,port)=>{
    if (port==='folder') return from.type==='folder';
    if (to.type==='playback') return types[from.type]?.driver==='tts-cli' || from.type==='file' || from.type==='save';
    if (port==='audio') return ['microphone','file','save'].includes(from.type) || types[from.type]?.driver==='tts-cli';
    return true;
  };
  if (!accepts(source,node,primary) || !accepts(node,target,edge.input)) return;
  const edges=project.edges.filter(e=>e.id!==edge.id);
  if (connectionError({...project,edges},edge.source,node.id,primary)) return;
  edges.push({...edge,target:node.id,input:primary});
  if (connectionError({...project,edges},node.id,edge.target,edge.input)) return;
  edges.push({id:newId,source:node.id,target:edge.target,input:edge.input});
  return edges;
}

// A loop is one scheduling unit. A completion wire waits for all its source units.
export function orderError(project, extra) {
  const edges = extra ? [...project.edges, extra] : project.edges;
  const units = new Map(project.nodes.map(n => [n.id,n.id]));
  for (const {loop,ids} of loopRegions(project.nodes,edges)) {
    for (const id of ids) units.set(id,loop.id);
  }
  const groups = new Map(project.groups.map(g => [g.id,g.nodeIds]));
  const waits = new Map([...units.values()].map(id => [id,new Set()]));
  for (const edge of edges) {
    if (isControl(edge)) {
      if (edge.input === 'condition' && units.get(edge.source) !== edge.source) return 'Use a condition outside the loop to control a sub-workflow.';
      const sources = edge.input === 'condition' ? [edge.source] : groups.get(edge.source);
      for (const target of groups.get(edge.target)) for (const source of sources) {
        waits.get(units.get(target)).add(units.get(source));
      }
    } else if (units.get(edge.target) !== units.get(edge.source)) {
      waits.get(units.get(edge.target)).add(units.get(edge.source));
    }
  }
  while (waits.size) {
    const ready = [...waits].find(([,deps]) => !deps.size);
    if (!ready) return 'This workflow connection would create a cycle or split a loop.';
    waits.delete(ready[0]);
    for (const deps of waits.values()) deps.delete(ready[0]);
  }
  return '';
}

export function nodeSummary({ type, config }) {
  const profile = types[type];
  if (profile.missing) return 'Missing · '+type;
  if (profile.problem) return profile.enabled ? 'Needs setup' : 'Disabled';
  switch (profile.driver ?? type) {
    case 'bash': return !profile.enabled ? 'Bash disabled' : config.script.trim().split('\n')[0] || 'Enter a Bash script';
    case 'chat': return 'Chat, voice or Run';
    case 'reply': return 'Send to conversation';
    case 'memory': return config.limit + ' recent messages';
    case 'ask': return config.question;
    case 'tts-cli': return profile.voices[config.model || profile.model];
    case 'audio-cli': return profile.model + ' · ' + (config.language || 'Auto') + ' · ' + config.format.toUpperCase();
    case 'collect': return 'Ordered JSON array';
    case 'foreach':
    case 'branch': return '';
    case 'file':
    case 'folder': return config.path || 'Choose a local path';
    case 'text-cli':
    case 'claude':
    case 'antigravity':
    case 'codex': return config.model || profile.model || 'CLI default model';
    case 'strata': return (config.mode === 'pi' ? 'Pi' : 'Direct') + ' · ' + (config.model || profile.model || profile.launchers[config.launcher] || config.launcher);
    case 'save': return config.filename || 'Choose a filename';
    case 'image-cli':
    case 'moss': return config.width + ' × ' + config.height + (profile.detail ? ' · ' + profile.detail : '');
  }
}

export function asText(value) {
  if (value == null) return '';
  if (value.kind === 'conversation') return [...value.history.map(m => m.role + ': ' + m.content),'user: ' + value.text].join('\n\n');
  if (value.kind === 'json') return JSON.stringify(value.value);
  if (typeof value === 'string') return value;
  return typeof value.path === 'string' ? value.path : JSON.stringify(value);
}

export function joinText(input,config={}) {
  const ports=inputs({type:'join',config});
  const result=ports.map((port,index)=>{
    if (input[port]===undefined) throw new Error('Connect text to '+portLabel(port)+'.');
    let text=asText(input[port]);
    if (index>0) text=text.replace(/^[\r\n]+/,'');
    if (index<ports.length-1) text=text.replace(/[\r\n]+$/,'');
    return text;
  }).filter(Boolean).join('\n\n');
  if (result.length > 1024 * 1024) throw new Error('Joined text exceeds 1,048,576 characters.');
  return result;
}

export function evaluateText(node, input) {
  if (node.type === 'cleanMarkdown') {
    if (input.value === undefined) throw Error('Connect Markdown to Value.');
    return cleanMarkdown(asText(input.value));
  }
  if (node.type === 'join') return joinText(input,node.config);
  if (node.type === 'combine') return combineText(input);
  return renderText(node.config, input);
}

export function combineText(input) {
  if (input.template === undefined) throw new Error('Connect a template containing $input.');
  if (input.replacement === undefined) throw new Error('Connect the replacement text.');
  const template = asText(input.template);
  const replacement = asText(input.replacement);
  const parts = template.split(/\$input\b/);
  if (parts.length === 1) throw new Error('Add $input to the template.');
  const length = template.length + (parts.length - 1) * (replacement.length - '$input'.length);
  if (length > 1024 * 1024) throw new Error('Combined text exceeds 1,048,576 characters.');
  return parts.join(replacement);
}

export function renderText(config, input) {
  let length = config.text.length;
  return config.text.replace(/\$input_(?:0[1-9]|[1-9]\d)\b/g, token => {
    const port = token.slice(1);
    const value = input[port] ?? config.values?.[port];
    if (value === undefined) throw new Error('Provide a value for ' + token + '.');
    const text = asText(value);
    length += text.length - token.length;
    if (length > 1024 * 1024) throw new Error('Combined text exceeds 1,048,576 characters.');
    return text;
  });
}

export function supportsChoices(type) {
  return ['codex', 'antigravity','claude', 'strata', 'text-cli'].includes(types[type]?.driver);
}

export function loopPorts(node) {
  return ['Item', 'Index', ...node.config.fields];
}

export function fieldAt(value, path) {
  for (const key of path.trim().split('.')) {
    if (value == null || !Object.hasOwn(value, key)) return undefined;
    value = value[key];
  }
  return value;
}

export function loopArray(output, path = '') {
  let value = output?.kind === 'json' ? output.value : output;
  if (typeof value === 'string') value = JSON.parse(value);
  if (path.trim()) value = fieldAt(value, path);
  else if (value && !Array.isArray(value)) {
    const arrays = Object.values(value).filter(Array.isArray);
    if (arrays.length === 1) value = arrays[0];
  }
  if (!Array.isArray(value)) throw new Error('For Each needs a JSON array. Check Array path.');
  return value;
}

export function loopValue(node, output, item, index) {
  if (output === 1) return String(index);
  const field = node.config.fields[output - 2];
  const value = output === 0 ? item : fieldAt(item, field);
  if (value === undefined) throw new Error('Missing field “' + field + '” on item ' + (index + 1));
  return typeof value === 'string' ? value : { kind: 'json', value };
}

// Wires define the loop boundary. Collect belongs to the loop but ends propagation.
export function loopRegions(nodes, edges) {
  const byId = new Map(nodes.map(n => [n.id, n]));
  const outgoing = new Map(nodes.map(n => [n.id, []]));
  for (const edge of edges) if (byId.has(edge.target)) outgoing.get(edge.source)?.push(edge.target);
  return nodes.filter(n => n.type === 'foreach').map(loop => {
    const ids = new Set([loop.id]);
    for (const id of ids) {
      if (byId.get(id).type === 'collect') continue;
      for (const target of outgoing.get(id)) ids.add(target);
    }
    return { loop, ids };
  });
}

export function routeName(node,index) {
  return index===node.config.routes.length-1 ? 'Else' : index===0 ? 'If' : 'Else if '+index;
}

// Preserve each pair of input and output wires, including the final Else output.
export function editRoutes(project,node,action,index) {
  const routes=node.config.routes;
  const last=routes.length-1;
  const order=routes.map((_,i)=>i);
  if(action==='add' && last<99) order.splice(last,0,-1);
  else if(action==='remove' && index>0 && index<last) order.splice(index,1);
  else if(action==='up' || action==='down'){
    const other=index+(action==='up'?-1:1);
    if(Math.min(index,other)<0 || Math.max(index,other)>=last) return;
    [order[index],order[other]]=[other,index];
  } else return;
  node.config.routes=order.map(i=>routes[i]??'');
  project.edges=project.edges.filter(edge=>{
    if(edge.source===node.id) {
      const next=order.indexOf(edge.output);
      if(next<0) return false;
      edge.output=next;
    }
    if(edge.target===node.id && edge.input!=='value') {
      const next=order.indexOf(Number(edge.input.slice(3)));
      if(next<0) return false;
      edge.input='if_'+next;
    }
    return true;
  });
}

function booleanInput(value,label) {
  if(value===undefined) throw Error('Connect input '+label+'.');
  const text=asText(value).trim().toLowerCase();
  if(['true','yes','1'].includes(text)) return true;
  if(['false','no','0'].includes(text)) return false;
  throw Error('Input '+label+' needs a Branch, gate, true/false, yes/no or 1/0.');
}

export function selectRoute(node,input) {
  const last=node.config.routes.length-1;
  for(let i=0;i<last;i++) if(booleanInput(input['if_'+i],routeName(node,i))) return i;
  return last;
}

export function evaluateGate(node, input) {
  if(node.type==='compare') return compareValues(node.config,input);
  const values = inputs(node).map(port=>booleanInput(input[port],port.toUpperCase()));
  const [a,b] = values;
  switch (node.type) {
    case 'and': return a && b;
    case 'or': return a || b;
    case 'xor': return a !== b;
    case 'nor': return !(a || b);
    case 'not': return !a;
  }
}

// Follow the microphone forward first. Required side inputs must not activate
// their other consumers. Group control wires act as dependencies between members.
export function microphoneWorkflow(project, micId) {
  return downstreamWorkflow({...project,edges:project.edges.filter(e=>e.input!=='runMessage')},micId);
}

function downstreamWorkflow(project, micId) {
  const members = new Map(project.groups.map(g => [g.id,g.nodeIds]));
  const next = new Map(project.nodes.map(n => [n.id,[]]));
  const previous = new Map(project.nodes.map(n => [n.id,[]]));
  for (const {source,target} of project.edges) {
    for (const from of members.get(source) ?? [source]) {
      for (const to of members.get(target) ?? [target]) {
        next.get(from).push(to);
        previous.get(to).push(from);
      }
    }
  }
  const ids = new Set([micId]);
  for (const id of ids) for (const to of next.get(id)) ids.add(to);
  for (const id of ids) for (const from of previous.get(id)) ids.add(from);
  const nodes = project.nodes.filter(n => ids.has(n.id));
  const groups = project.groups.map(g => ({...g,nodeIds:g.nodeIds.filter(id=>ids.has(id))}))
    .filter(g=>g.nodeIds.length);
  const endpoints = new Set([...ids,...groups.map(g=>g.id)]);
  return {...project,nodes,groups,edges:project.edges.filter(e=>endpoints.has(e.source) && endpoints.has(e.target))};
}

// A typed turn starts at Chat Input. Exclude its optional transcription chain.
export function chatWorkflow(project, id) {
  return downstreamWorkflow({...project, edges:project.edges.filter(e=>e.target !== id || !['external','runMessage'].includes(e.input))},id);
}

// Run preserves independent branches and shared inputs. Drop only the unused
// transcription chain when an opening message is connected.
export function openingWorkflow(project) {
  const starts = new Set(project.edges.filter(e=>e.input==='runMessage').map(e=>e.target));
  if (!starts.size) return project;
  const pending = new Set();
  const edges = project.edges.filter(e=>{
    if (e.input!=='external' || !starts.has(e.target)) return true;
    pending.add(e.source);
    return false;
  });
  const skip = new Set();
  const remaining = new Map();
  for (const e of edges) remaining.set(e.source,(remaining.get(e.source)||0)+1);
  while (pending.size) {
    const id = pending.values().next().value;
    pending.delete(id);
    if (remaining.get(id) || skip.has(id)) continue;
    skip.add(id);
    for (const e of edges) if (e.target===id) {
      remaining.set(e.source,remaining.get(e.source)-1);
      pending.add(e.source);
    }
  }
  const groups=project.groups.map(g=>({...g,nodeIds:g.nodeIds.filter(id=>!skip.has(id))})).filter(g=>g.nodeIds.length);
  for (const g of project.groups) if (!groups.some(item=>item.id===g.id)) skip.add(g.id);
  return {...project,groups,nodes:project.nodes.filter(n=>!skip.has(n.id)),edges:edges.filter(e=>!skip.has(e.source)&&!skip.has(e.target))};
}

// Transfer only the persisted graph. Runtime chat, results and recording paths stay local.
export function transferGraph(graph, clearPaths = false) {
  if (!graph || typeof graph.name !== 'string' || !graph.name.trim() ||
      typeof graph.description !== 'string' || !Array.isArray(graph.nodes) ||
      !Array.isArray(graph.edges) || !Array.isArray(graph.groups ?? [])) {
    throw Error('Choose a Relay workflow JSON file.');
  }
  const {name,description,nodes,edges,groups=[]}=structuredClone(graph);
  for (const n of nodes) {
    if (!n || typeof n.type!=='string' || !n.config || typeof n.config!=='object' || Array.isArray(n.config))
      throw Error('Invalid workflow node.');
    if (n.type==='microphone' || (clearPaths && ['file','folder'].includes(n.type))) n.config.path='';
  }
  return {name,description,nodes,edges,groups};
}

export function importName(name, projects) {
  const clean=name.replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').trim().replace(/^\.+/,'').replace(/[. ]+$/,'') || 'Workflow';
  const base=/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(clean) ? 'Workflow '+clean : clean;
  const taken=new Set(projects.flatMap(p=>[p.name,p.file.replace(/\.relay\.json$/i,'')]).map(s=>s.toLowerCase()));
  for(let i=1;;i++){
    const suffix=i===1?'':' ('+i+')';
    const candidate=base.slice(0,70-suffix.length).trimEnd()+suffix;
    if(!taken.has(candidate.toLowerCase())) return candidate;
  }
}

export const quotaPorts=['Remaining %','Available','Reset time','Full JSON','Known'];
export function quotaValue(report,index) {
  if(index===3) return report;
  return report.value[['remaining','available','reset',null,'known'][index]];
}

export function compareValues(config,input) {
  const values=['a','b'].map(key=>{
    const value=Object.hasOwn(input,key)?input[key]:config[key];
    if(value==null || !asText(value).trim()) throw Error('Compare needs both values. Check the Known output for missing quota.');
    return asText(value).trim();
  });
  const numeric=s=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?%?$/i.test(s);
  const date=s=>/^\d{4}-\d\d-\d\d(?:T.*)?$/.test(s);
  let mode=config.mode;
  if(mode==='auto') {
    if(values.every(numeric)) mode='number';
    else if(values.every(date)) mode='date';
    else if(values.some(numeric) || values.some(date)) throw Error('Mixed comparison types. Select Text to compare literally.');
    else mode='text';
  }
  const [a,b]=values.map(s=>{
    if(mode==='text') return s;
    const value=mode==='number' && numeric(s)?Number(s.replace(/%$/,'')):mode==='date' && date(s)?Date.parse(s):NaN;
    if(!Number.isFinite(value)) throw Error('Expected a valid '+mode+' value.');
    return value;
  });
  switch(config.operator) {
    case '==':return a===b;
    case '!=':return a!==b;
    case '<':return a<b;
    case '<=':return a<=b;
    case '>':return a>b;
    case '>=':return a>=b;
    default:throw Error('Choose a comparison operator.');
  }
}
