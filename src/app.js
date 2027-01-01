import {installManager,watchPiImage} from './manager.js';
import {formatReply} from './chat-format.js';
import { editRoutes, routeName, quotaPorts, quotaValue, transferGraph, importName, libraryCategories, openingWorkflow, chatWorkflow, microphoneWorkflow, isControl, orderError, isGate, loopRegions, loopArray, loopPorts, loopValue, supportsChoices, types, registerAgents, inputs, hasOutput, portLabel, nodeHeight, nodeWidth, nodeSummary, planConnection, insertOnWire, isComputedText, evaluateText, groupPlan } from './workflow.js';

const glyphs = {
  chat: '<path d="M4 4h16v13H9l-5 4Z M8 9h8m-8 4h5"/>',
  microphone: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/>',
  form: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h4"/>',
  paragraphs: '<path d="M4 4h16M4 8h10M4 15h16M4 19h12"/>',
  relay: '<path d="M5 8h5l4 8h5M5 16h5l4-8h5"/><circle cx="4" cy="8" r="1.5"/><circle cx="20" cy="16" r="1.5"/><circle cx="4" cy="16" r="1.5"/><circle cx="20" cy="8" r="1.5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  play: '<path d="M8 5.5v13a1 1 0 0 0 1.5.87l10-6.5a1 1 0 0 0 0-1.74l-10-6.5A1 1 0 0 0 8 5.5Z" fill="currentColor" stroke="none"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  pointer: '<path d="m6 3 12.5 10-6.2.7-2.6 5.5L6 3Z"/>',
  workflow: '<rect x="3" y="8.5" width="6" height="7" rx="1.3"/><rect x="15" y="3" width="6" height="6" rx="1.3"/><rect x="15" y="15" width="6" height="6" rx="1.3"/><path d="M9 12h3m0 0V6h3m-3 6v6h3"/>',
  pencil: '<path d="m14.5 5.5 4 4M4 20l4.7-1 11-11a1.8 1.8 0 0 0 0-2.5l-1.2-1.2a1.8 1.8 0 0 0-2.5 0l-11 11L4 20Z"/>',
  history: '<path d="M3 11a9 9 0 1 1 2.8 7M3 5v6h6m3-4v5l3 2"/>',
  sliders: '<path d="M4 6h7m4 0h5M4 12h3m4 0h9M4 18h10m4 0h2"/><circle cx="13" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>',
  hand: '<path d="M8 12V6a1.6 1.6 0 0 1 3.2 0v5-7a1.6 1.6 0 0 1 3.2 0v7-5a1.6 1.6 0 0 1 3.2 0v6-3a1.6 1.6 0 0 1 3.2 0v5a7 7 0 0 1-7 7h-1c-2.2 0-4-1-5.3-3L4 13a1.7 1.7 0 0 1 2.5-2l1.5 1Z"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14m-7-7v14"/>',
  fit: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/><rect x="9" y="9" width="6" height="6" rx="1"/>',
  terminal: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m7 9 3 3-3 3m6 0h4"/>',
  'chevron-up': '<path d="m6 15 6-6 6 6"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  'chevron-right': '<path d="m9 6 6 6-6 6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  text: '<path d="M4 5h16M12 5v14m-4 0h8M4 5v3m16-3v3"/>',
  file: '<path d="M6 3h7l5 5v13H6zM13 3v5h5M9 13h6m-6 4h6"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  braces: '<path d="M9 4c-3 0-3 1-3 4v1c0 2-1 3-3 3 2 0 3 1 3 3v1c0 3 0 4 3 4m6-16c3 0 3 1 3 4v1c0 2 1 3 3 3-2 0-3 1-3 3v1c0 3 0 4-3 4"/>',
  eye: '<path d="M2.5 12S6 6.5 12 6.5 21.5 12 21.5 12 18 17.5 12 17.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.5"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 5-4 3 2 4-5 6 6"/>',
  save: '<path d="M5 3h12l3 3v15H4V3h1Zm3 0v6h8V3M8 21v-7h8v7"/>',
  trash: '<path d="M4 7h16M10 11v6m4-6v6M9 7V4h6v3m3 0-1 13H7L6 7"/>',
  link: '<path d="m10 13 4-4m-5 7-1 1a3 3 0 0 1-4-4l4-4a3 3 0 0 1 4 0m3-1 1-1a3 3 0 0 1 4 4l-4 4a3 3 0 0 1-4 0"/>',
  home: '<path d="m3 11 9-7 9 7M5 10v10h5v-6h4v6h5V10"/>',
};

const $ = id => document.getElementById(id);
const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (glyphs[name] ?? '') + '</svg>';
const inlineIcon = (name, className = '') => '<span class="' + className + '" data-icon="' + name + '">' + icon(name) + '</span>';

for (const element of document.querySelectorAll('[data-icon]')) element.innerHTML = icon(element.dataset.icon);

const viewport = $('viewport');
const world = $('world');
const edgeCanvas = $('edges');
const edgeContext = edgeCanvas.getContext('2d');
const minimap = $('minimap-drawing');
const mapContext = minimap.getContext('2d');
const layout = $('layout');
const originalFile = 'relay.project.json';
const currentFile = new URLSearchParams(location.search).get('project') || originalFile;
const projectQuery = file => file === originalFile ? '' : '?project=' + encodeURIComponent(file);
const projectEndpoint = 'project' + projectQuery(currentFile);
const storageKey = 'relay.run-history.v1' + projectQuery(currentFile);
$('save-status').title = currentFile;
let project;
let projectVersion;
let selectedNode;
let selectedEdge;
let selectedGroup;
let selection = new Set();
let connecting;
let gesture;
let spacePressed = false;
let panMode = false;
let fitOnResize = true;
let view = { x: 0, y: 0, zoom: 1 };
let edgePaths = new Map();
let libraryWire, libraryNode;
let toastTimer;
let saveTimer;
let saveQueue = Promise.resolve();
let saveVersion = 0;
let savedVersion = 0;
let running = false;
let runningGroup;
const liveSteps = new Map();
let activeStep;
let lastContact;
let runNotice;
let modelBusy;
const staleRun = () => running && Date.now() - lastContact > 25000;
let logOpen = false;
let runs = readRuns();
const latestSteps = new Map();
const visitedEdges = new Set();
indexRuns();
let browserState;

function indexRuns() {
  latestSteps.clear();
  visitedEdges.clear();
  for (const run of runs) {
    for (const step of run.steps) {
      if (!latestSteps.has(step.nodeId)) latestSteps.set(step.nodeId, step);
    }
    for (const id of run.traversed ?? []) visitedEdges.add(id);
    if (!run.groupId) break;
  }
}

async function readRun(response) {
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  while (true) {
    const { value, done } = await reader.read().catch(() => {
      throw new Error('Lost connection to Relay before the run finished. Check the server and output folder before retrying.');
    });
    if (done) throw new Error('Run disconnected before completion.');
    buffer += value;
    let end;
    while ((end = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, end);
      buffer = buffer.slice(end + 1);
      if (!line.trim()) continue;
      const event = JSON.parse(line);
      lastContact = Date.now();
      if (event.heartbeat) {
        modelBusy = event.busy;
        continue;
      }
      if (event.audio) {
        if (activity) activity.firstAudio ??= performance.now()-activity.start;
        queueSpeech(event);
        continue;
      }
      if (event.partial) {
        streamReply(event.partial);
        continue;
      }
      if (event.received) {
        addMessage('user',event.received);
        continue;
      }
      if (event.question) {
        setPhase('Waiting for your answer');
        pendingAsk = event.id;
        addMessage('assistant',event.question);
        setTab('chat');
        $('draft').focus();
        continue;
      }
      if (!event.nodeId) return event;
      if (event.loopId) {
        const label = world.querySelector('[data-loop="' + event.loopId + '"] span');
        if (label) label.textContent = 'FOR EACH · ' + (event.index + 1) + ' / ' + event.total;
      }
      modelBusy = null;
      activeStep = event.status === 'running' ? { id: event.nodeId, started: Date.now() } : undefined;
      if (activeStep && activity) {
        const node=nodeById(event.nodeId);
        const driver=types[node?.type]?.driver;
        setPhase(driver==='strata' ? 'Connecting to Strata' : driver==='codex' ? 'Connecting to Codex' :
          driver==='audio-cli' ? 'Transcribing audio' : driver==='tts-cli' ? 'Synthesizing speech' :
          node?.name || types[node?.type]?.name || 'Running workflow');
      }
      liveSteps.set(event.nodeId, event.status);
      const element = world.querySelector('[data-id="' + event.nodeId + '"]');
      if (element) markStep(element);
    }
  }
}

const relayHeaders={'X-Relay':'1','X-Relay-Notice':document.body.dataset.notice};
async function api(path, method = 'GET', body, options = {}) {
  const headers = { ...relayHeaders };
  if (method === 'POST' && path.startsWith('run')) headers.Accept = 'application/x-ndjson';
  if (path === projectEndpoint && method === 'PUT' && projectVersion) headers['If-Match'] = projectVersion;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch('/api/' + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), ...options });
  const result = response.headers.get('Content-Type') === 'application/x-ndjson' ? await readRun(response) : await response.json();
  if (!response.ok || (method === 'POST' && path.startsWith('run') && result.error)) throw new Error(result.error ?? 'Request failed.');
  if (path === projectEndpoint) projectVersion = response.headers.get('ETag') || result.version;
  return result;
}

function readRuns() {
  try {
    const history = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return Array.isArray(history) ? history : [];
  } catch {
    return [];
  }
}

function showToast(message) {
  const toast = $('toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3600);
}

function saveStatus(label, failed = false) {
  $('save-status').lastElementChild.textContent = label;
  $('save-status').classList.toggle('unsaved', failed);
}

function snapshot() {
  const nodes = new Map(project.nodes.map(node => [node.id, node]));
  return { ...project, edges: project.edges.filter(edge => isControl(edge) || nodes.has(edge.target) && inputs(nodes.get(edge.target)).includes(edge.input)) };
}

function queueSave() {
  clearTimeout(saveTimer);
  const version = saveVersion;
  if (version === savedVersion) return;
  const data = structuredClone(snapshot());
  saveQueue = saveQueue.then(async () => {
    if (version <= savedVersion) return;
    try {
      await api(projectEndpoint, 'PUT', data, { keepalive: new TextEncoder().encode(JSON.stringify(data)).length < 60000 });
      savedVersion = version;
      if (version === saveVersion) saveStatus('Saved to project');
    } catch (error) {
      if (version === saveVersion) saveStatus('Save failed', true);
      showToast(error.message);
      return error;
    }
  });
}

function changed() {
  updateCombinedText();
  saveVersion++;
  saveStatus('Saving…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(queueSave, 220);
}

document.addEventListener('visibilitychange', () => {
  if (project && document.visibilityState === 'hidden' && saveVersion !== savedVersion) queueSave();
});

function nodeById(id) {
  return project.nodes.find(node => node.id === id);
}

function renderLibrary() {
  const query = $('node-search').value.trim().toLowerCase();
  const matches = Object.entries(types).filter(([, type]) => type.enabled !== false &&
    [type.name, type.description, type.group].some(text => text.toLowerCase().includes(query)));
  const groups = libraryCategories(matches);
  $('library-list').innerHTML = groups.map(group =>
    '<div class="node-group"><h3 class="group-title">' + escape(group) + '</h3>' +
    matches.filter(([, type]) => type.group === group).sort((a, b) => Number(!!a[1].problem) - Number(!!b[1].problem)).map(([id, type]) =>
      '<button class="library-item" draggable="true" data-type="' + id + '" title="' + escape(type.problem || type.setup || 'Add ' + type.name) + '">' +
      inlineIcon(type.icon, 'node-icon ' + type.color) + '<span><strong>' + escape(type.name) + '</strong>' +
      (type.problem || type.setup ? '<small class="needs-setup">Needs setup</small>' : '<small>' + escape(type.description) + '</small>') + '</span>' +
      inlineIcon('plus', 'add-icon') + '</button>').join('') + '</div>').join('') || '<p class="empty">No nodes match your search.</p>';
}

function portY(node, side, port) {
  if(node.type==='ifElse') return 76+28*(side==='output'?Number(port):inputs(node).indexOf(port));
  if (node.missingInputs && side==='input') return 84+node.missingInputs.indexOf(port)*22;
  if (port==='runMessage') return 123;
  if (node.type==='bash') return 102;
  if (side==='input' && supportsChoices(node.type)) return {prompt:94,context:116,system:138,writeFolder:160}[port];
  if (['external','question','message','system'].includes(port)) return port === 'system' ? 125 : 99;
  if (isGate(node.type) && side === 'input') return port === 'a' ? 78 : 104;
  if (node.type === 'collect' && side === 'input') return port === 'value' ? 100 : 126;
  if (node.type === 'file' && side === 'input') return port === 'path' ? 100 : 126;
  if (['branch','foreach','quota'].includes(node.type) && side === 'output') return 76 + 28 * Number(port);
  if (isComputedText(node) && side === 'input') return 82 + 26 * inputs(node).indexOf(port);
  const ports = side === 'input' ? inputs(node) : ['result'];
  return nodeHeight(node) / 2 + (ports.indexOf(port) - (ports.length - 1) / 2) * 20;
}

function renderPort(node, side, port) {
  const connected = project.edges.some(edge => side === 'input' ? edge.target === node.id && edge.input === port : edge.source === node.id && String(edge.output ?? 'result') === port);
  const branch = node.type === 'branch' && side === 'output';
  const loop = node.type === 'foreach' && side === 'output';
  const router=node.type==='ifElse';
  const route=router && (side==='output' ? node.config.routes[Number(port)].trim() || routeName(node,Number(port)) :
    port==='value'?'Value (optional)':routeName(node,inputs(node).indexOf(port)));
  const label = router ? route : node.type==='quota' ? quotaPorts[Number(port)] : node.type==='bash' ? (side==='input'?'stdin':'stdout') : loop ? loopPorts(node)[Number(port)] || '…' : branch ? node.config.responses[Number(port)].trim() || '…' : portLabel(port);
  const labeled = router || node.type==='quota' || (node.missingInputs && side==='input') || node.type==='bash' || (side==='input' && supportsChoices(node.type)) || ['external','runMessage','question','message','system'].includes(port) || loop || (isGate(node.type) && side === 'input') || (['file', 'collect'].includes(node.type) && side === 'input') || branch || (isComputedText(node) && side === 'input') || port === 'writeFolder';
  return '<button type="button" class="port ' + side + (router?' route-port':'') + (labeled ? ' labeled' : '') + (connected ? ' connected' : '') + '" data-port="' + port + '" ' +
    'style="--port-y:' + (portY(node, side, port) - 9) + 'px" aria-label="' + escape(node.name + ' ' + label + ' ' + side) +
    '"><span class="port-label">' + escape(label) + '</span></button>';
}

function displaySummary(node) {
  if (node.type === 'file' && project.edges.some(e => e.target === node.id && e.input === 'path')) return 'Connected path';
  return nodeSummary(node);
}

let capture;
function microphoneControls(node) {
  return '<div class="mic-controls" data-mic="' + node.id + '">' +
    '<button type="button" data-record>● Record</button>' +
    '<small role="status"></small></div>';
}

function updateMicrophones() {
  for (const panel of document.querySelectorAll('[data-mic]')) {
    const node = nodeById(panel.dataset.mic);
    if (!node) continue;
    const active = capture?.node === node;
    const toggle = panel.querySelector('[data-record]');
    toggle.textContent = active && !capture.saving ? (capture.started ? 'Stop' : 'Cancel') : '● Record';
    toggle.disabled = running || (!!capture && (!active || capture.saving));
    panel.classList.toggle('capturing', active && !!capture.started && !capture.saving);
    const label = panel.querySelector('small');
    const seconds = active && capture.started ? Math.floor((Date.now()-capture.started)/1000) : 0;
    label.textContent = !active ? (node.config.path ? 'Recording ready' : 'No recording') :
      capture.saving ? 'Saving…' : !capture.started ? 'Waiting for permission…' :
      'Recording · ' + Math.floor(seconds/60) + ':' + String(seconds%60).padStart(2,'0');
    label.title = node.config.path;
    if (panel.closest('#voice')) label.hidden = !active;
  }
}

function releaseMic(session) {
  clearInterval(session.timer);
  session.stream?.getTracks().forEach(track => track.stop());
}

function finishCapture(session, error) {
  releaseMic(session);
  if (capture !== session) return;
  capture = undefined;
  updateMicrophones();
  if (error) showToast(error.message || String(error));
}

function stopCapture(discard = false) {
  const session = capture;
  if (!session || session.saving) return;
  session.saving = true;
  if (!discard && session.started) prepareSpeech();
  if (session.recorder?.state === 'recording') session.recorder.stop();
  if (discard || !session.started) return finishCapture(session);
  releaseMic(session);
  updateMicrophones();
}

async function startCapture(node) {
  if (capture || running) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    return showToast('Open Relay in a browser with microphone support on localhost.');
  }
  clearPlayback();
  const session = capture = {node};
  updateMicrophones();
  try {
    session.stream = await navigator.mediaDevices.getUserMedia({audio:true});
    if (capture !== session) return releaseMic(session);
    const recorder = session.recorder = new MediaRecorder(session.stream);
    const chunks = [];
    let bytes = 0;
    recorder.ondataavailable = event => {
      if (capture !== session || !event.data.size) return;
      bytes += event.data.size;
      if (bytes > 64*1024*1024) return finishCapture(session, new Error('Recording exceeds 64 MB. Try a shorter recording.'));
      chunks.push(event.data);
    };
    recorder.onerror = event => finishCapture(session, event.error || new Error('Recording failed.'));
    recorder.onstop = async () => {
      if (capture !== session) return;
      releaseMic(session);
      session.saving = true;
      updateMicrophones();
      try {
        if (!bytes) throw new Error('No audio captured. Record again.');
        const audio = new Blob(chunks, {type:chunks[0].type || recorder.mimeType});
        const params = new URLSearchParams({workflow:project.name, node:node.id});
        const response = await fetch('/api/recordings?' + params, {method:'POST', headers:relayHeaders, body:audio});
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        if (nodeById(node.id) === node) {
          node.config.path = result.path;
          changed();
          queueSave();
          if (await saveQueue) return finishCapture(session);
        }
        finishCapture(session);
        if (nodeById(node.id) === node) await runWorkflow(undefined, node);
      } catch (error) { finishCapture(session,error); }
    };
    recorder.start(1000);
    session.started = Date.now();
    session.timer = setInterval(updateMicrophones,1000);
    updateMicrophones();
  } catch (error) {
    finishCapture(session,error.name === 'NotAllowedError' ? new Error('Allow microphone access for Relay in your browser and try again.') : error);
  }
}

document.addEventListener('click', event => {
  const panel = event.target.closest('[data-mic]');
  if (!panel) return;
  const node = nodeById(panel.dataset.mic);
  if (event.target.closest('[data-record]')) {
    if (capture?.node === node) stopCapture();
    else startCapture(node);
  }
});
window.addEventListener('pagehide', () => stopCapture(true));

const players = new Map();
let audioGeneration = 0;
let speechContext, speaking, turnAudioGeneration;
let speechQueue = Promise.resolve();
const streamedPlayers = new Set();

function queueSpeech({player,audio}) {
  streamedPlayers.add(player);
  const generation = turnAudioGeneration;
  speechQueue = speechQueue.then(async()=>{
    if (generation !== audioGeneration || !speechToggle.checked) return;
    const bytes = Uint8Array.from(atob(audio),c=>c.charCodeAt(0));
    await speakReply(bytes.buffer,generation);
  }).catch(error=>showToast(error.message));
}
$('stop-speech').onclick = clearPlayback;

// Resume during Send or microphone Stop, before the model takes time to answer.
function prepareSpeech() {
  if (!speechToggle.checked || !project.nodes.some(n=>n.type==='playback')) return;
  try {
    speechContext ??= new AudioContext();
    if (speechContext.state !== 'running') speechContext.resume().catch(()=>{});
  } catch { /* Report playback errors when speech arrives. */ }
}

async function speakReply(bytes,generation) {
  prepareSpeech();
  if (!speechContext) throw new Error('This browser does not support Web Audio.');
  const buffer = await speechContext.decodeAudioData(bytes);
  if (generation !== audioGeneration || !speechToggle.checked) return;
  if (speechContext.state !== 'running') throw new Error('Audio is blocked. Allow sound for Relay in your browser.');
  const source = speechContext.createBufferSource();
  source.buffer = buffer;
  source.connect(speechContext.destination);
  speaking = source;
  $('stop-speech').hidden = false;
  await new Promise(resolve=>{
    source.onended = () => {
      source.disconnect();
      if (speaking === source) {
        speaking = undefined;
        $('stop-speech').hidden = true;
      }
      resolve();
    };
    source.start();
  });
}

function clearPlayback() {
  audioGeneration++;
  speechQueue = Promise.resolve();
  speaking?.stop();
  speaking = undefined;
  $('stop-speech').hidden = true;
  for (const player of players.values()) {
    player.pause();
    URL.revokeObjectURL(player.src);
    player.remove();
  }
  players.clear();
}

function mountPlayers() {
  for (const [id,player] of players) {
    const host = !$('form').hidden ? $('form-feedback-audio') : world.querySelector('[data-id="'+id+'"] .audio-results');
    if (host && player.parentNode !== host) host.append(player);
  }
}

async function playResults(steps, conversational) {
  const generation = audioGeneration;
  for (const step of steps) {
    if (streamedPlayers.has(step.nodeId) || step.status !== 'success' || nodeById(step.nodeId)?.type !== 'playback') continue;
    const response = await fetch('/api/audio?path='+encodeURIComponent(step.output.path),{headers:relayHeaders});
    if (!response.ok) throw new Error('Cannot load the WAV file.');
    if (conversational) {
      if (generation !== audioGeneration || !speechToggle.checked) return;
      await speakReply(await response.arrayBuffer(),generation);
      if (generation !== audioGeneration) return;
      continue;
    }
    const blob = await response.blob();
    if (generation !== audioGeneration) return;
    const player = new Audio(URL.createObjectURL(blob));
    player.controls = true;
    player.setAttribute('aria-label','Play workflow audio');
    players.set(step.nodeId,player);
    mountPlayers();
    if (players.size === 1) {
      try { await player.play(); }
      catch (error) {
        if (generation === audioGeneration) showToast(error.name === 'NotAllowedError'
          ? 'Press Play to hear the reply.'
          : 'Audio playback failed. ' + (player.error?.message || error.message));
      }
    }
  }
}

function reuseControl(node) {
  const driver = types[node.type].driver;
  if (driver!=='codex' && driver!=='antigravity' && driver!=='claude' && !(driver==='strata' && node.config.mode==='pi')) return '';
  const toggle=(key,label,title)=>'<label class="reuse-control" title="'+title+'"><input type="checkbox" data-session-option="'+key+'" data-reuse="'+node.id+'"'+(node.config[key]?' checked':'')+'>'+label+'</label>';
  return '<div class="session-controls">'+
    toggle('reuseSession','Reuse session','Resume this agent’s native session within the same Relay chat.')+
    (driver==='strata' && !types[node.type].piDocker ? toggle('sharedPiMemory','Shared Pi memory','Let this chat read and write your normal Pi memory database across conversations.') : '')+'</div>';
}
document.addEventListener('change',event=>{
  const {reuse:id,sessionOption:key}=event.target.dataset;
  if (!id || !['reuseSession','sharedPiMemory'].includes(key)) return;
  const node = nodeById(id);
  node.config[key] = event.target.checked;
  for (const box of document.querySelectorAll('[data-reuse="'+id+'"][data-session-option="'+key+'"]')) box.checked = node.config[key];
  changed();
});

function sessionSettings(node) {
  const box = reuseControl(node);
  const memoryHelp=types[node.type].driver==='strata' && !types[node.type].piDocker ?
    '<p class="detail-help">Shared Pi memory lets the memory tool read and write your usual Pi database across chats. Off keeps the tool’s storage local to this session. Changing this does not erase existing messages.</p>' : '';
  return box ? box+'<p class="detail-help">In Chat, Reuse session resumes prior turns. New chat starts a fresh conversation.</p>'+memoryHelp :
    '<p class="detail-help">Direct sends each prompt independently. A connected Conversation History node includes recent messages and requests prefix caching.</p>';
}
function nodeContent(node) {
  if (node.type === 'playback') return '<div class="audio-results"></div>';
  if (node.type==='compare' || node.type==='quota') return '<div class="logic-readout"></div>';
  if (node.type === 'microphone') return microphoneControls(node);
  if (isGate(node.type) || ['ifElse','branch','foreach'].includes(node.type)) return '';
  if (node.type === 'text') {
    return '<textarea class="node-text" readonly maxlength="32768" aria-label="Text value" ' +
      'title="Double-click to edit" placeholder="Double-click to write…">\n' + escape(node.config.text) + '</textarea>';
  }
  if (node.type === 'preview') return '<div class="node-preview" aria-live="polite"></div>';
  if (isComputedText(node)) {
    const label = node.type === 'cleanMarkdown' ? 'Plain text' : node.type === 'join' ? 'Joined text' : 'Combined text';
    const extra=node.type==='join' ? (inputs(node).length-2)*26 : 0;
    return '<textarea class="combined-text" style="--extra-ports:'+extra+'px" readonly aria-label="' + label + '"></textarea>';
  }
  const summary = escape(displaySummary(node));
  return '<div class="node-summary" title="' + summary + '">' + summary + '</div>';
}

// Resolve relative paths through the same local picker used at execution.
// A late response must never replace a newer selection.
const pathCache = new WeakMap();
function currentPath(node) {
  if (node.type === 'file' && project.edges.some(e => e.target === node.id)) {
    const last = latestSteps.get(node.id);
    if (last?.status !== 'success') throw new Error('Run to resolve the connected file.');
    return last.output;
  }
  const path = node.config.path;
  if (!path) throw new Error('Choose a ' + node.type + '.');
  let entry = pathCache.get(node);
  if (entry?.path !== path) {
    clearTimeout(entry?.timer);
    entry = { path };
    pathCache.set(node, entry);
    entry.timer = setTimeout(async () => {
      try {
        entry.absolutePath = (await api('path', 'POST', { kind: node.type, path })).absolutePath;
      } catch (error) {
        entry.error = error.message;
      }
      if (pathCache.get(node) === entry && node.config.path === path) updateCombinedText();
    }, 120);
  }
  if (!entry.absolutePath) throw new Error(entry.error || 'Resolving path…');
  return entry.absolutePath;
}

function updateCombinedText() {
  const fields = world.querySelectorAll('.combined-text');
  for (const panel of world.querySelectorAll('.node-preview')) {
    const target = panel.closest('.node').dataset.id;
    const edge = project.edges.find(item => item.target === target);
    const source = edge && nodeById(edge.source);
    if (latestSteps.get(target)?.status !== 'skipped' && source?.type === 'file' && source.config.mode !== 'text') {
      let path, message;
      try { path = currentPath(source); } catch (error) { message = error.message; }
      const file = { kind: 'file', path };
      if (path && isImage(file)) {
        // Keep the output a path. Only this panel interprets it as an image.
        if (panel.firstElementChild?.dataset.previewPath === path) continue;
        panel.innerHTML = imageMarkup(file);
        const preview = panel.firstElementChild;
        preview.dataset.previewPath = path;
        preview.title = path;
        loadImage(preview);
      } else {
        const text = path ?? message;
        if (panel.textContent !== text) panel.innerHTML = '<pre class="preview-text" tabindex="0">' + escape(text) + '</pre>';
      }
    }
  }
  if (!fields.length) return;
  const values = new Map();

  function resolveText(id) {
    if (values.has(id)) return values.get(id);
    const node = nodeById(id);
    let value;
    if (node.type === 'folder' || (node.type === 'file' && node.config.mode !== 'text')) {
      value = currentPath(node);
    } else if (isComputedText(node) || node.type === 'text') {
      const input = {};
      for (const edge of project.edges) {
        if (edge.target !== id || !inputs(node).includes(edge.input)) continue;
        let upstream = resolveText(edge.source);
        if (nodeById(edge.source).type==='ifElse' && latestSteps.get(edge.source)?.route!==edge.output) throw Error('Route not selected.');
        if (nodeById(edge.source).type==='quota') upstream=quotaValue(upstream,edge.output);
        if (nodeById(edge.source).type === 'foreach') {
          const values = upstream.value;
          if (!values.length) throw new Error('No items');
          upstream = loopValue(nodeById(edge.source), edge.output, values.at(-1), values.length - 1);
        }
        if (nodeById(edge.source).type === 'branch' && nodeById(edge.source).config.responses[edge.output].trim() !== upstream) {
          throw new Error('Branch not selected.');
        }
        input[edge.input] = upstream;
      }
      value = evaluateText(node, input);
    } else {
      const step = latestSteps.get(id);
      if (step?.status !== 'success') throw new Error('Run the workflow to get the output of ' + node.name + '.');
      value = step.output;
    }
    values.set(id, value);
    return value;
  }

  for (const field of fields) {
    try {
      const value = resolveText(field.closest('.node').dataset.id);
      if (field.value !== value) field.value = value;
      field.placeholder = 'Empty result';
    } catch (error) {
      field.value = '';
      field.placeholder = error.message;
    }
  }
}

function renderPreviews() {
  for (const panel of world.querySelectorAll('.node-preview')) {
    const id = panel.closest('.node').dataset.id;
    const edge = project.edges.find(item => item.target === id);
    const step = latestSteps.get(id);
    if (step?.status === 'skipped') {
      panel.textContent = step.message;
    } else if (!edge || !visitedEdges.has(edge.id) || !step) {
      const message = edge ? 'Run to preview' : 'Connect an output';
      panel.innerHTML = inlineIcon('eye') + '<span>' + message + '</span>';
    } else if (isImage(step.output)) {
      panel.innerHTML = imageMarkup(step.output);
      loadImage(panel.firstElementChild);
    } else {
      panel.innerHTML = '<pre class="preview-text" tabindex="0">' + escape(stepContent(step)) + '</pre>';
    }
  }
}

function groupPort(group, side, port, label, y) {
  return '<button class="port group-port ' + side + '" data-port="' + port + '" style="--port-y:' + (y-8) +
    'px" aria-label="' + escape(group.name + ' ' + label) + '"><span>' + label + '</span></button>';
}

function renderGroups() {
  $('group-layer').innerHTML = project.groups.map(group =>
    '<section class="group-box" data-group="' + group.id + '">' +
    groupPort(group, 'input', 'start', 'Input', 60) +
    groupPort(group, 'input', 'condition', 'Only if', 82) +
    groupPort(group, 'output', 'result', 'Done', 60) +
    '<div class="group-header">' + inlineIcon('workflow') +
    '<button class="group-title-button" title="Edit sub-workflow">' + escape(group.name) + '</button>' +
    '<button class="primary-button group-run" aria-label="Run ' + escape(group.name) + '"' +
    (running ? ' disabled' : '') + '>' + inlineIcon('play') +
    (runningGroup === group.id ? 'Running…' : 'RUN') + '</button></div></section>'
  ).join('');
  positionGroups();
}

function positionGroups() {
  for (const box of world.querySelectorAll('.loop-outline')) {
    const members = box.members.map(nodeById).filter(Boolean);
    if (!members.length) continue;
    const {x,y,w,h} = boundingBox(members.map(nodeRect));
    Object.assign(box.style, {left:(x-16)+'px',top:(y-40)+'px',width:(w+32)+'px',height:(h+56)+'px'});
  }
  for (const box of $('group-layer').children) {
    const group = project.groups.find(item => item.id === box.dataset.group);
    const bounds = groupBounds(group);
    box.style.left = bounds.x + 'px';
    box.style.top = bounds.y + 'px';
    box.style.width = bounds.w + 'px';
    box.style.height = bounds.h + 'px';
    box.classList.toggle('selected', group.id === selectedGroup);
  }
}

// Older projects store the type label as the default node name.
function customName(node) {
  const name = node.name.trim();
  return name === types[node.type].name ? '' : name;
}

function renderNodes() {
  renderGroups();
  world.innerHTML = project.nodes.map(node => {
    const type = types[node.type];
    const browse = node.type === 'file' || node.type === 'folder'
      ? '<button type="button" class="node-browse" data-browse="' + node.type + '" aria-label="Browse for ' + node.type + '">Browse</button>'
      : '';
    return '<div class="node' + (type.missing || type.problem?' unavailable':'') + '" data-id="' + node.id + '" tabindex="0" aria-label="' + escape(node.name + ', ' + type.name) +
      '" style="left:' + node.x + 'px;top:' + node.y + 'px;width:' + nodeWidth(node) + 'px;height:' + nodeHeight(node) + 'px">' +
      '<span class="running-badge" hidden>Running</span>' +
      '<span class="input-badge"' + (node.isInput ? '' : ' hidden') + '>Input</span>' +
      '<div class="node-top">' + inlineIcon(type.icon, 'node-icon ' + type.color) +
      '<span class="node-type ' + type.color + '">' + escape(type.name) + '</span><i class="node-status"></i>' + browse + '</div>' +
      '<div class="node-name">' + escape(customName(node)) + '</div>' +
      nodeContent(node) + reuseControl(node) +
      inputs(node).map(port => renderPort(node, 'input', port)).join('') +
      (node.type==='ifElse' ? node.config.routes.map((_,i)=>renderPort(node,'output',String(i))).join('') :
       node.type==='quota' ? quotaPorts.map((_,i)=>renderPort(node,'output',String(i))).join('') :
       node.type === 'foreach' ? loopPorts(node).map((_, i) => renderPort(node, 'output', String(i))).join('') :
       node.type === 'branch' ? node.config.responses.map((_, i) => renderPort(node, 'output', String(i))).join('') :
        hasOutput(node) ? renderPort(node, 'output', 'result') : '') + '</div>';
  }).join('');
  for (const {loop, ids} of loopRegions(project.nodes, project.edges)) {
    const box = document.createElement('div');
    box.className = 'loop-outline';
    box.dataset.loop = loop.id;
    box.members = [...ids];
    const label = document.createElement('span');
    const step = latestSteps.get(loop.id);
    label.textContent = 'FOR EACH' + (step?.output ? ' · ' + step.output.value.length + ' items' : '');
    box.append(label);
    world.prepend(box);
  }
  positionGroups();
  mountPlayers();
  updateMicrophones();
  renderPreviews();
  updateCombinedText();
  const edges = snapshot().edges.length;
  $('graph-count').textContent = project.nodes.length + (project.nodes.length === 1 ? ' node' : ' nodes') +
    ' · ' + edges + (edges === 1 ? ' connection' : ' connections');
  updateMarks();
}

const providers={codex:'ChatGPT · Codex',claude:'Claude Code',antigravity:'Gemini · Antigravity'};
function logicReadout(element,node) {
  const box=element.querySelector('.logic-readout');
  if(!box) return;
  const c=node.config;
  const result=latestSteps.get(node.id)?.output;
  if(node.type==='quota') {
    const data=result?.value;
    const match=data && data.provider===c.provider && data.period===c.period && data.minimum===Number(c.minimum);
    const label=match ? data.known ? data.remaining+'% left' : 'Unknown' : 'Run to check';
    box.textContent=providers[c.provider]+'\n'+label+'\n'+(c.period==='lowest'?'Lowest':c.period)+' · ≥ '+c.minimum+'%';
    if(match && data.known) {
      const meter=document.createElement('progress');
      meter.max=100;meter.value=data.remaining;
      box.append(meter);
    }
    box.title=match ? data.reason || data.windows.map(w=>w.name+' · '+w.remaining+'% · '+(w.reset || 'No reset time')).join('\n') : '';
  } else {
    const value=k=>project.edges.some(e=>e.target===node.id && e.input===k)?k.toUpperCase():c[k]||'…';
    box.textContent=value('a')+' '+c.operator+' '+value('b')+(typeof result==='boolean'?'\nLast run · '+result:'');
    box.title=box.textContent;
  }
}
function markStep(element) {
  const id = element.dataset.id;
  logicReadout(element,nodeById(id));
  const status = liveSteps.get(id) ?? latestSteps.get(id)?.status;
  element.classList.toggle('running', status === 'running' && !staleRun());
  element.querySelector('.running-badge').textContent = staleRun() ? 'No response' : 'Running';
  element.querySelector('.running-badge').hidden = status !== 'running';
  element.classList.toggle('executed', status === 'success');
  element.classList.toggle('failed', status === 'error');
}

function updateMarks() {
  $('create-group').hidden = selection.size < 2 || Boolean(selectedGroup || connecting || gesture?.kind === 'marquee');
  for (const box of $('group-layer').children) box.classList.toggle('selected', selectedGroup === box.dataset.group);
  for (const element of world.querySelectorAll('.node')) {
    const id = element.dataset.id;
    element.classList.toggle('selected', selection.has(id));
    markStep(element);
    for (const port of element.querySelectorAll('.output')) {
      port.classList.toggle('armed', connecting?.source === id && port.dataset.port === String(connecting.output ?? 'result'));
    }
  }
  for (const port of $('group-layer').querySelectorAll('.group-port')) {
    const id = port.closest('.group-box').dataset.group;
    const out = port.classList.contains('output');
    port.classList.toggle('armed', out && connecting?.source === id);
    port.classList.toggle('connected', project.edges.some(e => out ? e.source === id : e.target === id && e.input === port.dataset.port));
  }
  viewport.classList.toggle('connecting', Boolean(connecting));
  const hint = $('canvas-hint');
  hint.hidden = Boolean(project.nodes.length) && !connecting;
  hint.textContent = connecting ? 'Choose an input port to connect.' : 'Add a node from the library to start.';
  if (connecting?.edge) hint.textContent = 'Drop on an input to reconnect or on empty space to disconnect.';
  draw();
}

function selectNodes(ids, show = false, groupId) {
  selection = new Set(ids);
  selectedGroup = groupId;
  selectedNode = selection.size === 1 && !groupId ? [...selection][0] : undefined;
  selectedEdge = undefined;
  if (show) {
    layout.classList.add('show-inspector');
    layout.classList.remove('show-library');
    updatePanels();
  }
  updateMarks();
  renderInspector();
}

function selectNode(id, show = false) {
  selectNodes([id], show);
}

function selectionHasGroupedNodes() {
  return project.groups.some(group => group.nodeIds.some(id => selection.has(id)));
}

function createGroup() {
  if (selection.size < 2 || selectedGroup) return;
  if (selectionHasGroupedNodes()) {
    showToast('Remove grouped nodes from their current sub-workflow in the inspector first.');
    return;
  }
  let number = 1;
  while (project.groups.some(group => group.name === 'Sub-workflow ' + number)) number++;
  const group = { id: crypto.randomUUID(), name: 'Sub-workflow ' + number, nodeIds: [...selection] };
  project.groups.push(group);
  renderGroups();
  selectNodes(group.nodeIds, false, group.id);
  revealBounds(groupBounds(group));
  changed();
}

$('create-group').onclick = createGroup;

function selectEdge(id) {
  selection.clear();
  selectedGroup = undefined;
  selectedEdge = id;
  selectedNode = undefined;
  if (id) {
    layout.classList.add('show-inspector');
    layout.classList.remove('show-library');
    updatePanels();
  }
  updateMarks();
  renderInspector();
}

function ungroup(id) {
  project.groups = project.groups.filter(g => g.id !== id);
  project.edges = project.edges.filter(e => e.source !== id && e.target !== id);
  connecting = undefined;
  renderGroups();
}

function detachNode(id) {
  const group = project.groups.find(item => item.nodeIds.includes(id));
  if (!group) return;
  group.nodeIds = group.nodeIds.filter(member => member !== id);
  if (!group.nodeIds.length) ungroup(group.id);
  return group;
}

function addToGroup(id) {
  const group = project.groups.find(item => item.id === id);
  if (!group || !selection.size || selectionHasGroupedNodes()) return;
  group.nodeIds.push(...selection);
  if (project.edges.some(isControl)) {
    const error = orderError(project);
    if (error) {
      group.nodeIds.splice(-selection.size);
      return showToast(error);
    }
  }
  renderGroups();
  if (selection.size > 1) selectNodes(group.nodeIds, false, group.id);
  else renderInspector();
  revealBounds(groupBounds(group));
  changed();
  showToast('Added to “' + group.name + '”.');
}

function leaveGroup(node) {
  const group = detachNode(node.id);
  if (!group) return;
  if (group.nodeIds.length) {
    const box = groupBounds(group);
    const { x, y, w, h } = nodeRect(node);
    // Keep the node where it is unless the resized box still covers it.
    if (x + w > box.x && x < box.x + box.w && y + h > box.y && y < box.y + box.h) {
      const obstacles = [...project.groups.map(groupBounds), ...project.nodes.filter(n => n !== node).map(nodeRect)];
      const candidates = obstacles.flatMap(rect => [
        { x: rect.x - w - 24, y }, { x: rect.x + rect.w + 24, y },
        { x, y: rect.y - h - 24 }, { x, y: rect.y + rect.h + 24 },
      ]);
      const distance = point => Math.hypot(point.x - x, point.y - y);
      const free = candidates.sort((a, b) => distance(a) - distance(b)).find(point =>
        clampCoordinate(point.x) === point.x && clampCoordinate(point.y) === point.y &&
        obstacles.every(rect => point.x + w + 16 <= rect.x || point.x >= rect.x + rect.w + 16 ||
          point.y + h + 16 <= rect.y || point.y >= rect.y + rect.h + 16));
      if (free) Object.assign(node, free);
    }
  }
  renderNodes();
  renderInspector();
  revealBounds(nodeRect(node));
  changed();
  showToast('Removed from “' + group.name + '”. Connections kept.');
}

function removeSelection() {
  if (selectedNode) {
    if (capture?.node.id === selectedNode) stopCapture(true);
    project.nodes = project.nodes.filter(node => node.id !== selectedNode);
    project.edges = project.edges.filter(edge => edge.source !== selectedNode && edge.target !== selectedNode);
    detachNode(selectedNode);
  } else if (selectedEdge) {
    project.edges = project.edges.filter(edge => edge.id !== selectedEdge);
  } else return;
  connecting = undefined;
  selection.clear();
  selectedNode = undefined;
  selectedEdge = undefined;
  renderNodes();
  renderInspector();
  changed();
}

function voiceKey(type) {
  return 'relay.'+type+'.voice';
}
function lastVoice(type) {
  try {
    const id=localStorage.getItem(voiceKey(type));
    if (id && Object.hasOwn(types[type].voices,id)) return id;
  } catch { /* Storage is optional. */ }
}
function changeVoice(node,key,value) {
  const type=node.type;
  if (!['phonon','piper'].includes(type) || key!=='model') return false;
  const voices=types[type].voices;
  const id=value;
  if (!id || !Object.hasOwn(voices,id)) return false;
  node.config.model=id;
  try {
    localStorage.setItem(voiceKey(type),id);
  } catch { /* Keep the workflow selection even if storage is unavailable. */ }
  return true;
}

function addNode(type, point) {
  if (project.nodes.length >= 200) {
    showToast('This project has reached its 200-node limit.');
    return;
  }
  setTab('editor');
  const definition = types[type];
  if (!definition || definition.enabled===false) return;
  const node = {
    id: crypto.randomUUID(), type, name: definition.name, isInput: false,
    x: 0, y: 0, config: structuredClone(definition.defaults),
  };
  if (['phonon','piper'].includes(type)) node.config.model=lastVoice(type) || definition.model;
  if (!point) {
    const center = toWorld({ x: viewport.clientWidth / 2, y: viewport.clientHeight / 2 });
    node.x = center.x - nodeWidth(node) / 2;
    node.y = center.y - nodeHeight(node) / 2;
    const available = (x, y) => project.nodes.every(item =>
      x + nodeWidth(node) + 16 <= item.x || item.x + nodeWidth(item) + 16 <= x ||
      y + nodeHeight(node) + 16 <= item.y || item.y + nodeHeight(item) + 16 <= y);
    const origin = { x: node.x, y: node.y };
    const bounds = graphBounds();
    const candidates = [
      origin, { x: origin.x, y: origin.y + 120 }, { x: origin.x, y: origin.y - 120 },
      { x: origin.x + 212, y: origin.y }, { x: origin.x - 212, y: origin.y },
      { x: bounds.x + bounds.w + 52, y: origin.y },
    ];
    const position = candidates.find(({ x, y }) => available(x, y));
    node.x = position.x;
    node.y = position.y;
  } else {
    node.x = point.x - nodeWidth(node) / 2;
    node.y = point.y - nodeHeight(node) / 2;
  }
  node.x = clampCoordinate(node.x);
  node.y = clampCoordinate(node.y);
  project.nodes.push(node);
  if (point) {
    const plan=insertionAt(node,toScreen(point));
    if (plan) project.edges=plan.edges;
  }
  if (!point) revealBounds(nodeRect(node));
  selectNode(node.id, true);
  renderNodes();
  changed();
}

function field(label, key, value, options = {}) {
  const attr = 'data-setting="' + key + '"';
  const max = options.max ?? 8192;
  let control;
  if (options.rows) {
    control = '<textarea ' + attr + ' rows="' + options.rows + '" maxlength="' + max + '" ' +
      (options.className ? 'class="' + options.className + '" ' : '') + 'spellcheck="' + String(!options.code) + '">\n' + escape(value) + '</textarea>';
  } else if (options.choices) {
    control = '<span class="select-wrap"><select ' + attr + '>' +
      Object.entries(options.choices).map(([id, name]) => '<option value="' + escape(id) + '"' + (id === value ? ' selected' : '') + '>' + escape(name) + '</option>').join('') +
      '</select>' + inlineIcon('chevron-down') + '</span>';
  } else {
    control = '<input ' + attr + ' value="' + escape(value) + '" maxlength="' + max + '" placeholder="' + escape(options.placeholder) + '"' +
      (options.number ? ' inputmode="numeric"' : '') + '>';
  }
  return '<label class="field' + (options.code ? ' code' : '') + '"><span>' + label + '</span>' + control + '</label>';
}

function variableFields(node) {
  const ports = inputs(node);
  if (!ports.length) return '';
  return '<h3 class="settings-title">Variable fallbacks</h3>' + ports.map(port => {
    const wired = project.edges.some(edge => edge.target === node.id && edge.input === port);
    return '<label class="field code"><span>' + portLabel(port) + ' <small>' + (wired ? '· connected' : '· optional') + '</small></span>' +
      '<input data-variable="' + port + '" value="' + escape(node.config.values[port]) + '" placeholder="Default text" maxlength="8192"></label>';
  }).join('');
}

function pathField(label, kind, value, id = 'node-path') {
  return '<div class="field"><label for="' + id + '">' + label + '</label><div class="browse-row"><input id="' + id + '" data-setting="path" value="' +
    escape(value) + '" placeholder="Choose a local ' + kind + '" maxlength="4096"><button class="secondary-button" data-browse="' + kind + '">Browse</button></div></div>';
}

function responseEditor(node) {
  const branch = node.type === 'branch';
  if (['moss', 'image-cli'].includes(types[node.type].driver)) {
    return '<button class="secondary-button" data-classify>Structured output</button>' +
      '<p class="detail-help">Add a question and a Strata vision node to classify the generated image. The original image stays available.</p>';
  }
  if (!branch && !supportsChoices(node.type)) return '';
  const { structured, responses = ['YES', 'NO'] } = node.config;
  const toggle = branch ? '' : '<label class="input-flag"><input type="checkbox" data-structured' +
    (structured ? ' checked' : '') + '>Structured output</label>';
  const output = !branch && !['codex','antigravity','claude'].includes(types[node.type].driver)
    ? field('Output type', 'outputType', node.config.outputType || 'text', { choices: { text: 'Text', json: 'JSON' } }) : '';
  if (!branch && !structured) return output + toggle + (node.config.outputType === 'json'
    ? '<p class="detail-help">Describe the JSON fields in your prompt. Relay validates the reply and formats it for Preview or Save result.</p>' : '');
  const invalid = responses.some(v => !v.trim()) || new Set(responses.map(v => v.trim())).size !== responses.length;
  return output + toggle + '<div class="response-list"><strong>' + (branch ? 'Branch responses' : 'Valid responses') + '</strong>' +
    responses.map((v, i) => '<div class="browse-row"><input data-response="' + i + '" aria-label="Response ' + (i + 1) +
      '" maxlength="200" value="' + escape(v) + '" placeholder="Enter a response"><button class="secondary-button" data-remove-response="' +
      i + '" aria-label="Remove response ' + (i + 1) + '"' + (responses.length === 1 ? ' disabled' : '') + '>×</button></div>').join('') +
    '<small data-response-error' + (invalid ? '' : ' hidden') + '>Enter unique, non-empty responses.</small>' +
    (responses.length < 100 ? '<button class="secondary-button" data-add-response>+ Add response</button>' : '') + '</div>';
}

function discoverFields(node, source) {
  const edge = project.edges.find(e => e.target === node.id);
  const output = latestSteps.get(source ?? edge?.source)?.output;
  try {
    const items = loopArray(output, node.config.arrayPath);
    const keys = new Set(node.config.fields);
    for (const item of items) {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        for (const key of Object.keys(item)) if (key.trim() && key.length <= 200 && !/[\x00-\x1f]/.test(key)) keys.add(key);
      }
    }
    node.config.fields = [...keys].slice(0,100);
    return keys.size > 0;
  } catch { return false; }
}

function routeSettings(node) {
  const routes=node.config.routes;
  const last=routes.length-1;
  return '<div class="response-list"><strong>Routes in priority order</strong>'+routes.map((name,i)=>{
    const label=routeName(node,i);
    const button=(action,text,title,disabled)=>'<button type="button" class="secondary-button" data-route-action="'+action+
      '" data-index="'+i+'" aria-label="'+title+' '+label+'"'+(disabled?' disabled':'')+'>'+text+'</button>';
    return '<span>'+label+'</span><div class="browse-row"><input data-route-name="'+i+'" maxlength="80" aria-label="'+
      label+' output name" placeholder="Optional name" value="'+escape(name)+'">'+
      (i===last?'':(last>1?button('up','↑','Move up',i===0)+button('down','↓','Move down',i===last-1):'')+
        (i>0?button('remove','×','Remove',false):''))+'</div>';
  }).join('')+(last<99?'<button type="button" class="secondary-button" data-route-action="add">+ Add else if</button>':'')+'</div>';
}

function renderSettings(node) {
  const config = node.config;
  const profile = types[node.type];
  switch (profile.driver ?? node.type) {
    case 'ifElse': return routeSettings(node);
    case 'quota':
      return field('Provider','provider',config.provider,{choices:providers})+
        field('Quota window','period',config.period,{choices:{lowest:'Lowest remaining', '5h':'5 hours',weekly:'Weekly'}})+
        field('Minimum remaining (%)','minimum',config.minimum,{number:true,max:8})+
        '<p class="detail-help">Available is true at or above the minimum. Use Known to handle unavailable limits. Hover over the result to see reset times.</p>';
    case 'compare': {
      const operand=k=>project.edges.some(e=>e.target===node.id && e.input===k)?
        '<p class="detail-help">'+k.toUpperCase()+' · Connected</p>':field(k.toUpperCase(),k,config[k]);
      return field('Compare as','mode',config.mode,{choices:{auto:'Automatic',number:'Number',text:'Text',date:'ISO date'}})+
        operand('a')+field('Operator','operator',config.operator,{choices:Object.fromEntries(['==','!=','<','<=','>','>='].map(op=>[op,op]))})+operand('b');
    }
    case 'join': {
      const ports=inputs(node);
      const wired=project.edges.some(e=>e.target===node.id && e.input===ports.at(-1));
      return '<p class="detail-help">'+ports.length+' inputs · one paragraph per input</p>'+
        '<button type="button" class="secondary-button add-input" data-join-count="1"'+(ports.length>=99?' disabled':'')+'>'+inlineIcon('plus')+'Add input</button>'+
        (ports.length>2 ? '<button type="button" class="secondary-button" data-join-count="-1"'+(wired?' disabled title="Disconnect the last input first"':'')+'>Remove last input</button>' : '');
    }
    case 'bash': return (profile.enabled?'':!profile.available?'<p class="detail-help">Bash is unavailable on this computer. This script cannot run.</p>':'<p class="detail-help">Bash is disabled. Open Settings → Bash execution to review permissions.</p>') + field('Bash script','script',config.script,{rows:9,code:true,max:32768}) +
      '<p class="detail-help">For example, <code>tr a-z A-Z</code> converts the incoming text to uppercase. Use <code>input=$(cat)</code> to read it into a variable.</p>';
    case 'memory': return field('Previous messages (0–100)', 'limit', config.limit);
    case 'chat': return config.runMessage ? field('Legacy opening message','runMessage',config.runMessage,{rows:3}) : '';
    case 'ask': return field('Question','question',config.question,{rows:3});
    case 'foreach':
      return field('Array path', 'arrayPath', config.arrayPath, {placeholder:'Auto · e.g. data.files'}) +
        field('Execution', 'execution', config.execution, {choices:{sequential:'Sequential',parallel:'Parallel · 2 at a time'}}) +
        field('On error', 'onError', config.onError, {choices:{stop:'Stop loop',continue:'Continue with next item'}}) +
        '<div class="response-list"><strong>Output fields</strong>' +
        config.fields.map((v,i) => '<div class="browse-row"><input data-loop-field="' + i + '" maxlength="200" aria-label="Field ' + (i+1) +
          '" placeholder="Field name" value="' + escape(v) + '"><button class="secondary-button" data-remove-field="' + i +
          '" aria-label="Remove field ' + (i+1) + '">×</button></div>').join('') +
        (config.fields.length < 100 ? '<button class="secondary-button" data-add-field>+ Add field</button>' : '') +
        '<button class="secondary-button" data-detect>Detect from last run</button></div>';
    case 'stopStrata':
      return field('Launcher','launcher',config.launcher,{choices:{'':'Default Strata launcher',...types.strata?.launchers}});
    case 'text':
      return field('Text value', 'text', config.text, { rows: 5, max: 32768 }) +
        '<button type="button" class="secondary-button add-input" data-add-input>' + inlineIcon('plus') + 'Add input</button>' +
        '<div class="variable-fields" id="variable-fields">' + variableFields(node) + '</div>';
    case 'file':
    case 'folder':
      return pathField('Local path', node.type, config.path) +
        (node.type === 'file' ? field('Output', 'mode', config.mode, { choices: { path: 'File path', text: 'Read as text' } }) : '');
    case 'save':
      return pathField('Destination folder', 'folder', config.path) +
        field('Filename', 'filename', config.filename, { max: 200, placeholder: 'result' });
    case 'claude':
    case 'antigravity':
    case 'codex': {
      const wire = project.edges.find(edge => edge.target === node.id && edge.input === 'writeFolder');
      const folder = wire && nodeById(wire.source);
      const browsers=profile.browserServers || [];
      const permission=(key,label,disabled=false)=>'<label class="input-flag"><input type="checkbox" data-setting="'+key+'"'+
        (config[key]?' checked':'')+(disabled && !config[key]?' disabled':'')+'>'+label+'</label>';
      const claude=profile.driver==='claude';
      if(claude || profile.driver==='antigravity'){
        return sessionSettings(node) +
          field('Model','model',config.model,{placeholder:profile.model || 'Use CLI default'}) +
          field('Reasoning effort','effort',config.effort,{choices:{'':'CLI default',...(claude?{}:{none:'None'}),low:'Low',medium:'Medium',high:'High',xhigh:'Extra high',max:'Max'}}) +
          field('Output type','outputType',config.outputType,{choices:{text:'Text',json:'JSON',file:'File',image:'Image'}}) +
          '<h3>Permissions</h3>' +
          (folder ? '<div class="field write-access"><span>Write folder</span><strong>'+escape(folder.config.path || 'Choose a path')+'</strong></div>' : '')+
          field(folder?'Access when disconnected':'Workspace access','sandbox',config.sandbox,{choices:{'read-only':'Read only','workspace-write':'Workspace write'}})+
          permission('commands','Terminal commands (requires write access)')+
          permission('urlAccess','Read URLs')+
          (claude ? field('Web search','webSearch',config.webSearch,{choices:{disabled:'Disabled',live:'Live'}})+
            permission('browserAutomation','Use trusted browser MCP servers')+
            permission('mcpAccess','Use other trusted MCP servers')+
            '<p class="detail-help">Uses local approvals in Manage nodes → MCP trust. Commands and MCP tools can access the network and files outside the working folder. Web controls apply to Claude’s built-in tools.</p>'
          : permission('browserAutomation','Execute browser actions')+
          permission('mcpAccess','Use Antigravity MCP servers')+
          '<p class="detail-help">Checked options follow Google CLI permissions. MCP tools can modify files independently. URL access is separate from search. System instructions are included in each request.</p>');
      }
      const trust=profile.trustedMcpNames?.length ?
        '<p class="detail-help">Local MCP auto-approval · '+escape(profile.trustedMcpNames.join(', '))+'</p>' : '';
      return sessionSettings(node) + trust + field('Model', 'model', config.model, { placeholder: profile.model || 'Use CLI default' }) +
        field('Output type', 'outputType', config.outputType || 'text',
          { choices: { text: 'Text', json: 'JSON', file: 'File', image: 'Image' } }) +
        '<h3>Permissions</h3>' +
        field('Web search','webSearch',config.webSearch ?? 'cached',{choices:{disabled:'Disabled',cached:'Cached',live:'Live'}}) +
        permission('internetAccess','Internet access for commands') +
        '<p class="detail-help">Allows shell commands to send data over the network. Web search works separately.</p>' +
        permission('browserAutomation','Browser automation',!browsers.length) +
        '<p class="detail-help">'+(browsers.length ? 'Controls these trusted browser bridges only · '+escape(browsers.join(', ')) :
          'Add and trust a browser server named playwright in Manage Nodes → MCP trust. Other MCP tools have separate access.')+'</p>' +
        (folder ? '<div class="field write-access"><span>Write folder</span><strong>' +
          escape(folder.config.path || 'Choose a path on the Folder node') + '</strong></div>' : '') +
        field(folder ? 'Access when disconnected' : 'Workspace access', 'sandbox', config.sandbox,
          { choices: { 'read-only': 'Read only', 'workspace-write': 'Workspace write' } });
    }
    case 'tts-cli':
      return field('Voice','model',config.model || profile.model,{choices:profile.voices});
    case 'audio-cli':
      if (profile.transcribeOnly) return field('Audio language','language',config.language,{placeholder:'Auto · es, en, fr…',max:3});
      return field('Audio language', 'language', config.language, {placeholder:'Auto · es, en, fr…', max:3}) +
        field('Task', 'task', config.task, {choices:{transcribe:'Transcribe', translate:'Translate to English'}}) +
        field('Transcript format', 'format', config.format, {choices:{text:'Plain text',srt:'Subtitles (SRT)'}});
    case 'text-cli':
      return field('Model', 'model', config.model, { placeholder: profile.model || 'Use CLI default' });
    case 'strata': {
      const choices = { ...profile.launchers };
      const wire=project.edges.find(e=>e.target===node.id && e.input==='writeFolder');
      const folder=wire&&nodeById(wire.source);
      const option=(key,label)=>'<label class="input-flag"><input type="checkbox" data-setting="'+key+'"'+(config[key]?' checked':'')+'>'+label+'</label>';
      const permissions=config.mode!=='pi'?'':profile.piDocker?
        '<h3>Pi permissions · Docker</h3>'+
        (folder?'<div class="field write-access"><span>Write folder</span><strong>'+escape(folder.config.path||'Choose a folder')+'</strong></div>':'')+

        (profile.piDriveAvailable ? option('driveRead','Read all of C: · includes private files and credentials') :
          config.driveRead ? option('driveRead','Windows drive unavailable · uncheck before running') : '')+
        option('commands','Terminal commands in container')+option('internetAccess','Internet access')+
        option('cadcraftAccess','CADCraft MCP · inspect drawing')+option('blenderAccess','Blender MCP · inspect scene')+
        '<p class="detail-help">Docker is required for every Pi launcher. Shared host memory and host skills are unavailable. Disconnect Write folder to prevent workspace writes. Network access includes reachable local services. MCP inspection runs on the host. Changes start a new Pi session.</p>':
        '<p class="detail-help">Pi Docker is not configured. Native Pi has the permissions of your user account.</p>';
      if (!Object.hasOwn(choices, config.launcher)) choices[config.launcher] = 'Unavailable launcher';
      return field('Launcher', 'launcher', config.launcher, { choices }) +
        (profile.warmLaunchers?.includes(config.launcher) ? '<button type="button" class="secondary-button" data-stop-local>Stop local server</button><small>Stays loaded until stopped or Relay closes. Starts again on the next run.</small>' : '') +
        field('Mode', 'mode', config.mode, { choices: { direct: 'Direct model', pi: 'Pi agent · tools and skills' } }) +
        sessionSettings(node) + field('Model', 'model', config.model, { placeholder: profile.model || 'Use launcher default' }) + permissions;
    }
    case 'image-cli':
    case 'moss':
      return field('Width (px)', 'width', config.width, { number: true }) +
        field('Height (px)', 'height', config.height, { number: true }) +
        field('Seed', 'seed', config.seed, { number: true, placeholder: 'Random' });
    default: return '';
  }
}

function timeoutField(label, key, node) {
  const format = seconds => !seconds ? 'No timeout' : seconds % 60 ? seconds + ' sec' : seconds / 60 + ' min';
  const fallback = types[node.type][key];
  const value = node.config[key] ?? '';
  const presets = [0, 60, 180, 300, 600, 900, 1800, 3600, 7200, 14400, 86400];
  const custom = value !== '' && !presets.includes(Number(value));
  return '<label class="field"><span>' + label + '</span><span class="select-wrap"><select data-timeout="' + key + '">' +
    '<option value="">Default · ' + format(fallback) + '</option>' +
    presets.map(n => '<option value="' + n + '"' + (String(n) === value ? ' selected' : '') + '>' + format(n) + '</option>').join('') +
    '<option value="custom"' + (custom ? ' selected' : '') + '>Custom…</option></select>' + inlineIcon('chevron-down') +
    '</span></label><label class="field" ' + (custom ? '' : 'hidden') + '><span>Seconds (1–86400)</span>' +
    '<input type="number" min="1" max="86400" required data-seconds="' + key + '" value="' +
    (custom ? escape(value) : fallback || 600) + '"></label>';
}

function groupPicker() {
  if (!project.groups.length || selectionHasGroupedNodes()) return '';
  return '<label class="field"><span>Add to sub-workflow</span><span class="select-wrap">' +
    '<select data-add-to-group><option value="" disabled selected>Choose a sub-workflow</option>' +
    project.groups.map(group => '<option value="' + group.id + '">' + escape(group.name) + '</option>').join('') +
    '</select>' + inlineIcon('chevron-down') + '</span></label>';
}

function inputFlagControl() {
  const label = selection.size === 1 ? 'Input node' : 'Input nodes';
  return '<label class="input-flag"><input type="checkbox" id="input-flag">' +
    '<span>' + label + '</span><small id="input-count"></small></label>';
}

function syncInputFlag() {
  const checkbox = $('input-flag');
  if (!checkbox) return;
  const count = project.nodes.filter(node => selection.has(node.id) && node.isInput).length;
  checkbox.checked = count === selection.size;
  checkbox.indeterminate = count > 0 && count < selection.size;
  $('input-count').textContent = selection.size > 1 ? count + ' of ' + selection.size : '';
}

function renderInspector() {
  const panel = $('inspector-body');
  const group = project.groups.find(item => item.id === selectedGroup);
  const node = nodeById(selectedNode);
  const edge = project.edges.find(item => item.id === selectedEdge);
  const remove = label => '<div class="inspector-footer"><button class="danger-button" data-remove>' + inlineIcon('trash') + label + '</button></div>';
  if (group || selection.size > 1) {
    panel.innerHTML = '<div class="inspector-scroll">' +
      (group ? field('Sub-workflow name', 'groupName', group.name, { max: 70 }) : '') +
      '<h3 class="settings-title">' + selection.size + (selection.size === 1 ? ' node' : ' nodes') + '</h3>' +
      inputFlagControl() +
      '<ul class="group-members">' + [...selection].map(id => '<li>' + escape(nodeById(id).name) + '</li>').join('') + '</ul>' +
      (group ? '<button class="secondary-button" data-ungroup>Ungroup</button>' +
        '<p class="detail-help">Connect Done to another box’s Input to run it next. Only if accepts a Branch, If / Else route or logic gate and defaults to true. RUN tests this box alone, ignoring both controls.</p>'
        : groupPicker() + '<p class="detail-help">Shift-click to adjust the selection, then choose Create sub-workflow.</p>') + '</div>';
  } else if (node) {
    const type = types[node.type];
    let settings = type.missing ? '' : renderSettings(node) + responseEditor(node);
    if (type.missing || type.problem || type.setup || (type.launchers && !Object.hasOwn(type.launchers,node.config.launcher))) {
      const connected=project.edges.filter(e=>e.target===node.id).map(e=>e.input);
      const choices=Object.entries(types).filter(([id,t])=>id!==node.type && (t.driver && t.enabled || node.type==='invalid-import' && !t.missing && t.enabled!==false) && !t.problem &&
        connected.every(key=>inputs({type:id,config:t.defaults}).includes(key)));
      settings=(node.type==='invalid-import'?'<p class="detail-help">'+escape(node.config.error)+'</p>':'')+'<button class="secondary-button" data-open-manager>Manage nodes</button>'+
        '<label class="field">Replace node<select data-replacement><option value="">Choose compatible inputs…</option>'+
        choices.map(([id,t])=>'<option value="'+id+'">'+escape(t.name)+'</option>').join('')+'</select></label>'+settings;
    }
    if (type.driver || node.type==='bash') settings += timeoutField('Execution timeout', 'timeoutSeconds', node);
    if (['moss', 'strata'].includes(type.driver)) {
      settings += timeoutField('Server startup timeout', 'startupTimeoutSeconds', node);
    }
    const membership = project.groups.find(item => item.nodeIds.includes(node.id));
    panel.innerHTML = '<div class="inspector-scroll"><div class="node-detail">' +
      inlineIcon(type.icon, 'node-icon ' + type.color) + '<div><div class="detail-type ' + type.color + '">' + escape(type.name) +
      '</div><div class="detail-name">' + escape(customName(node)) + '</div></div></div><p class="detail-help">' + escape(type.help) + '</p>' +
      (type.driver ? '<p class="agent-source">' + escape(type.source) +
        (type.problem || type.setup ? '<br><span class="needs-setup">' + escape(type.problem || type.setup) + ' Check Node Manager.</span>' : '') + '</p>' : '') +
      inputFlagControl() +
      (membership ? '<div class="field membership"><span>' + escape(membership.name) +
        '</span><button type="button" class="secondary-button" data-leave-group>Remove from sub-workflow</button></div>' : groupPicker()) +
      field('Node name', 'name', customName(node), { max: 100 }) +
      (settings ? '<hr class="settings-divider"><h3 class="settings-title">Configuration</h3>' + settings : '') +
      '</div>' + remove('Remove node');
  } else if (edge) {
    panel.innerHTML = '<div class="inspector-scroll"><div class="node-detail">' + inlineIcon('link', 'node-icon violet') +
      '<div class="detail-name">Connection</div></div><p class="detail-help">' + escape(endpoint(edge.source).name) +
      ' → ' + escape(endpoint(edge.target).name) + ' · ' + portLabel(edge.input) + '</p></div>' + remove('Remove connection');
  } else {
    panel.innerHTML = '<div class="empty"><strong>Select a node</strong><p>Choose a node or connection to edit its settings.</p></div>';
  }
  syncInputFlag();
}

function refreshNode(node) {
  const element = world.querySelector('[data-id="' + node.id + '"]');
  logicReadout(element,node);
  element.querySelector('.node-name').textContent = customName(node);
  const summary = element.querySelector('.node-summary');
  if (summary) {
    summary.textContent = displaySummary(node);
    summary.title = summary.textContent;
  }
  const text = element.querySelector('.node-text');
  if (text && text.value !== node.config.text) text.value = node.config.text;
  element.setAttribute('aria-label', node.name + ', ' + types[node.type].name);
}

function setNodeText(node, value) {
  const previous = inputs(node);
  node.config.text = value;
  const ports = inputs(node);
  if (previous.join() === ports.join()) return;

  // Only rebuild the ports so typing a variable keeps the caret in place.
  const element = world.querySelector('[data-id="' + node.id + '"]');
  element.style.height = nodeHeight(node) + 'px';
  element.querySelectorAll('.port').forEach(port => port.remove());
  element.insertAdjacentHTML('beforeend', ports.map(port => renderPort(node, 'input', port)).join('') +
    renderPort(node, 'output', 'result'));
  if (selectedNode === node.id && $('variable-fields')) $('variable-fields').innerHTML = variableFields(node);
  positionGroups();
  draw();
}

function finishTextEdit() {
  const edges = snapshot().edges;
  if (edges.length === project.edges.length) return;
  project.edges = edges;
  renderNodes();
}

function updateSetting(event) {
  const node = nodeById(selectedNode);
  const setting = event.target.dataset.setting;
  const variable = event.target.dataset.variable;
  if (setting === 'groupName') {
    project.groups.find(item => item.id === selectedGroup).name = event.target.value.trim() || 'Sub-workflow';
    renderGroups();
    changed();
    return;
  }
  if(node?.type==='ifElse' && event.target.hasAttribute('data-route-name')){
    node.config.routes[Number(event.target.dataset.routeName)]=event.target.value;
    renderNodes();
    changed();
    return;
  }
  if (node && event.target.hasAttribute('data-loop-field')) {
    node.config.fields[Number(event.target.dataset.loopField)] = event.target.value;
    renderNodes();
    changed();
    return;
  }
  if (node && event.target.hasAttribute('data-response')) {
    const values = node.config.responses;
    values[Number(event.target.dataset.response)] = event.target.value;
    $('inspector-body').querySelector('[data-response-error]').hidden =
      values.every(v => v.trim()) && new Set(values.map(v => v.trim())).size === values.length;
    if (node.type === 'branch') renderNodes();
    changed();
    return;
  }
  if (!node || (!setting && !variable)) return;
  const value = event.target.type==='checkbox' ? event.target.checked : event.target.value;
  if (changeVoice(node,setting,value)) {
  } else if (variable) node.config.values[variable] = value;
  else if (setting === 'name') {
    node.name = value.trim() || types[node.type].name;
    $('inspector-body').querySelector('.detail-name').textContent = customName(node);
  } else if (setting === 'text') {
    setNodeText(node, value);
  } else {
    node.config[setting] = value;
  }
  refreshNode(node);
  if (node.type === 'file' && setting === 'mode') renderPreviews();
  changed();
}

$('inspector-body').addEventListener('input', updateSetting);
$('inspector-body').addEventListener('change', event => {
  const el = event.target;
  const key = el.dataset.timeout || el.dataset.seconds;
  if (key) {
    const node = nodeById(selectedNode);
    const custom = el.dataset.timeout ? el.closest('label').nextElementSibling.querySelector('input') : el;
    const editing = el === custom || el.value === 'custom';
    custom.closest('label').hidden = !editing;
    if (editing && !custom.checkValidity()) {
      custom.reportValidity();
      custom.value = node.config[key] || types[node.type][key] || 600;
      return;
    }
    node.config[key] = editing ? String(custom.valueAsNumber) : el.value;
    if (editing && el !== custom) custom.select();
    changed();
    return;
  }
  if (el.dataset.setting==='browserAutomation') renderInspector();
  if (['mode','launcher'].includes(el.dataset.setting) && types[nodeById(selectedNode)?.type]?.driver==='strata') {
    renderNodes();
    renderInspector();
    return;
  }
  if (event.target.hasAttribute('data-structured') || event.target.dataset.setting === 'outputType') {
    const node = nodeById(selectedNode);
    if (event.target.hasAttribute('data-structured')) {
      node.config.structured = event.target.checked;
      node.config.responses ??= ['YES', 'NO'];
      if (node.config.structured && node.config.outputType) node.config.outputType = 'text';
    } else if (node.config.outputType !== 'text' && node.config.structured) node.config.structured = false;
    renderInspector();
    changed();
    return;
  }
  if (event.target.id === 'input-flag') {
    const marked = event.target.checked;
    for (const node of project.nodes) {
      if (!selection.has(node.id)) continue;
      node.isInput = marked;
      world.querySelector('[data-id="' + node.id + '"] .input-badge').hidden = !marked;
    }
    syncInputFlag();
    changed();
    return;
  }
  if (event.target.matches('[data-add-to-group]')) addToGroup(event.target.value);
  if (event.target.dataset.setting === 'text') finishTextEdit();
});
$('inspector-body').addEventListener('click', event => {
  const routeButton=event.target.closest('[data-route-action]');
  if(routeButton){
    const node=nodeById(selectedNode);
    const action=routeButton.dataset.routeAction;
    const index=Number(routeButton.dataset.index);
    if(action==='remove' && project.edges.some(e=>(e.source===node.id && e.output===index) ||
        (e.target===node.id && e.input==='if_'+index)) &&
        !confirm('Remove this condition and disconnect its wires? A sub-workflow without an Only if wire runs unconditionally.')) return;
    editRoutes(project,node,action,index);
    connecting=undefined;
    renderNodes();
    renderGroups();
    renderInspector();
    if(action==='add') $('inspector-body').querySelector('[data-route-name="'+(node.config.routes.length-2)+'"]').focus();
    changed();
    return;
  }
  const stopButton=event.target.closest('[data-stop-local]');
  if (stopButton) {
    const node=nodeById(selectedNode);
    stopButton.disabled=true;
    api('stop-local','POST',{type:node.type,launcher:node.config.launcher})
      .then(({stopped})=>showToast(stopped?'Local server stopped.':'No server started by Relay for this launcher.'))
      .catch(error=>showToast(error.message)).finally(()=>{stopButton.disabled=false});
    return;
  }
  const fieldButton = event.target.closest('[data-add-field],[data-remove-field],[data-detect]');
  if (fieldButton) {
    const node = nodeById(selectedNode);
    const fields = node.config.fields;
    const add = fieldButton.hasAttribute('data-add-field');
    if (add) fields.push('');
    else if (fieldButton.hasAttribute('data-detect')) {
      if (!discoverFields(node)) return showToast('Run the JSON source first and check the array path.');
    } else {
      const index = Number(fieldButton.dataset.removeField);
      if (project.edges.some(e => e.source === node.id && e.output === index+2) &&
          !confirm('Remove this field and its wires?')) return;
      fields.splice(index,1);
      project.edges = project.edges.filter(e => e.source !== node.id || e.output !== index+2);
      for (const edge of project.edges) if (edge.source === node.id && edge.output > index+2) edge.output--;
      connecting = undefined;
    }
    renderNodes();
    renderInspector();
    if (add) $('inspector-body').querySelector('[data-loop-field="' + (fields.length-1) + '"]').focus();
    changed();
    return;
  }
  if (event.target.closest('[data-classify]')) {
    const source = nodeById(selectedNode);
    const profile = types.strata;
    if (!profile?.enabled || profile.problem) return showToast('Configure Strata with vision to classify images.');
    if (project.nodes.length > 198 || project.edges.length > 998) return showToast('Not enough room for two nodes and wires.');
    const x = clampCoordinate(graphBounds().x + graphBounds().w + 52);
    const question = { id: crypto.randomUUID(), name: 'Image question', type: 'text', x, y: source.y,
      config: { text: 'Is the main subject clearly visible?', values: {} } };
    const classifier = { id: crypto.randomUUID(), name: 'Image classifier', type: 'strata',
      x: clampCoordinate(x + 298), y: source.y, config: { ...profile.defaults, mode: 'direct', structured: true, responses: ['YES','NO'] } };
    project.nodes.push(question, classifier);
    const group = project.groups.find(g => g.nodeIds.includes(source.id));
    if (group) group.nodeIds.push(question.id, classifier.id);
    for (const [node, input] of [[question, 'prompt'], [source, 'context']]) {
      project.edges.push({ id: crypto.randomUUID(), source: node.id, target: classifier.id, input });
    }
    renderNodes();
    renderGroups();
    selectNode(classifier.id, true);
    revealBounds(nodeRect(classifier));
    changed();
    return;
  }
  const responseButton = event.target.closest('[data-add-response], [data-remove-response]');
  if (responseButton) {
    const node = nodeById(selectedNode);
    const list = node.config.responses;
    const add = responseButton.hasAttribute('data-add-response');
    if (add) list.push('');
    else {
      const index = Number(responseButton.dataset.removeResponse);
      const wired = project.edges.some(e => e.source === node.id && e.output === index);
      if (wired && !confirm('Remove this branch and disconnect its wires?')) return;
      list.splice(index, 1);
      if (node.type === 'branch') {
        project.edges = project.edges.filter(e => e.source !== node.id || e.output !== index);
        for (const edge of project.edges) if (edge.source === node.id && edge.output > index) edge.output--;
        connecting = undefined;
      }
    }
    renderNodes();
    positionGroups();
    renderInspector();
    if (add) $('inspector-body').querySelector('[data-response="' + (list.length - 1) + '"]').focus();
    changed();
    return;
  }
  if (event.target.closest('[data-leave-group]')) {
    leaveGroup(nodeById(selectedNode));
    return;
  }
  if (event.target.closest('[data-ungroup]')) {
    ungroup(selectedGroup);
    renderNodes();
    selectNodes([]);
    changed();
    return;
  }
  const joinButton=event.target.closest('[data-join-count]');
  if (joinButton) {
    const node=nodeById(selectedNode);
    if (node?.type!=='join' || joinButton.disabled) return;
    node.config.inputCount=inputs(node).length+Number(joinButton.dataset.joinCount);
    renderNodes();
    renderInspector();
    draw();
    changed();
    return;
  }
  if (event.target.closest('[data-add-input]')) {
    const node = nodeById(selectedNode);
    const used = new Set(inputs(node));
    const field = $('inspector-body').querySelector('[data-setting="text"]');
    let index = 1;
    while (used.has('input_' + String(index).padStart(2, '0'))) index++;
    const token = '$input_' + String(index).padStart(2, '0');
    const prefix = field.value && !/\s$/.test(field.value) ? ' ' : '';
    if (index > 99 || field.value.length + prefix.length + token.length > field.maxLength) {
      showToast('This text has reached its input or length limit.');
      return;
    }
    field.value += prefix + token;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.focus();
    field.setSelectionRange(field.value.length - token.length, field.value.length);
  }
  if (event.target.closest('[data-remove]')) removeSelection();
  const browse = event.target.closest('[data-browse]');
  if (browse) openBrowser(nodeById(selectedNode), browse.dataset.browse);
});

function toWorld(point) {
  return { x: (point.x - view.x) / view.zoom, y: (point.y - view.y) / view.zoom };
}

function toScreen(point) {
  return { x: point.x * view.zoom + view.x, y: point.y * view.zoom + view.y };
}

function canvasPoint(event) {
  const box = viewport.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
}

function clampCoordinate(value) {
  return Math.max(-18000, Math.min(18000, Math.round(value)));
}

function boundingBox(rects) {
  const x = Math.min(...rects.map(rect => rect.x));
  const y = Math.min(...rects.map(rect => rect.y));
  return {
    x, y,
    w: Math.max(...rects.map(rect => rect.x + rect.w)) - x,
    h: Math.max(...rects.map(rect => rect.y + rect.h)) - y,
  };
}

function nodeRect(node) {
  return { x: node.x, y: node.y, w: nodeWidth(node), h: nodeHeight(node) };
}

function groupBounds(group) {
  const { x, y, w, h } = boundingBox(group.nodeIds.map(id => nodeRect(nodeById(id))));
  return { x: x - 18, y: y - 106, w: w + 36, h: h + 124 };
}

function graphBounds() {
  if (!project.nodes.length) return { x: 0, y: 0, w: 200, h: 150 };
  return boundingBox([...project.nodes.map(nodeRect), ...project.groups.map(groupBounds)]);
}

function revealBounds({ x, y, w, h }) {
  const start = toScreen({ x, y });
  const end = toScreen({ x: x + w, y: y + h });
  if (start.x < 12 || start.y < 12 || end.x > viewport.clientWidth - 12 || end.y > viewport.clientHeight - 52) fitView();
  else draw();
}

function fitView() {
  if (!viewport.clientWidth || !viewport.clientHeight) return;
  const bounds = graphBounds();
  const xPadding = viewport.clientWidth >= 730 ? 94 : 38;
  const yPadding = viewport.clientHeight >= 430 ? 112 : 48;
  const zoom = Math.max(.18, Math.min(1, (viewport.clientWidth - xPadding) / bounds.w, (viewport.clientHeight - yPadding) / bounds.h));
  view = {
    zoom,
    x: (viewport.clientWidth - bounds.w * zoom) / 2 - bounds.x * zoom,
    y: (viewport.clientHeight - bounds.h * zoom) / 2 - bounds.y * zoom - 12,
  };
  draw();
}

function zoomTo(zoom, position = { x: viewport.clientWidth / 2, y: viewport.clientHeight / 2 }) {
  fitOnResize = false;
  const anchor = toWorld(position);
  view.zoom = Math.max(.15, Math.min(2, zoom));
  view.x = position.x - anchor.x * view.zoom;
  view.y = position.y - anchor.y * view.zoom;
  draw();
}

function configureCanvas(canvas, context) {
  const scale = window.devicePixelRatio || 1;
  const width = Math.round(canvas.clientWidth * scale);
  const height = Math.round(canvas.clientHeight * scale);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
}

function endpoint(id) {
  return nodeById(id) ?? project.groups.find(g => g.id === id);
}

function portPoint(node, side, port) {
  if (node.nodeIds) {
    const bounds = groupBounds(node);
    return toScreen({x:bounds.x + (side === 'output' ? bounds.w : 0), y:bounds.y + (port === 'condition' ? 82 : 60)});
  }
  return toScreen({ x: node.x + (side === 'output' ? nodeWidth(node) : 0), y: node.y + portY(node, side, port) });
}

function curve(a, b) {
  const path = new Path2D();
  const bend = Math.max(34 * view.zoom, Math.min(145 * view.zoom, Math.abs(b.x - a.x) * .52));
  path.moveTo(a.x, a.y);
  path.bezierCurveTo(a.x + bend, a.y, b.x - bend, b.y, b.x, b.y);
  return path;
}

function draw() {
  if (!project || !viewport.clientWidth || !viewport.clientHeight) return;
  world.style.transform = 'translate(' + view.x + 'px, ' + view.y + 'px) scale(' + view.zoom + ')';
  $('group-layer').style.transform = world.style.transform;
  const dotStep = 20 * view.zoom;
  viewport.style.backgroundSize = dotStep + 'px ' + dotStep + 'px';
  viewport.style.backgroundPosition = (view.x % dotStep) + 'px ' + (view.y % dotStep) + 'px';
  $('zoom-value').textContent = Math.round(view.zoom * 100) + '%';
  configureCanvas(edgeCanvas, edgeContext);
  edgePaths = new Map();
  const nodes = new Map(project.nodes.map(node => [node.id, node]));
  for (const edge of snapshot().edges) {
    if (edge === connecting?.edge) continue;
    const source = nodes.get(edge.source) ?? endpoint(edge.source);
    const target = nodes.get(edge.target) ?? endpoint(edge.target);
    const start = portPoint(source, 'output', edge.output ?? 'result');
    const end = portPoint(target, 'input', edge.input);
    const path = curve(start, end);
    edgePaths.set(edge.id, path);
    const active = edge.id === selectedEdge;
    const visited = visitedEdges.has(edge.id);
    const nearby = selection.has(edge.source) || selection.has(edge.target);
    edgeContext.strokeStyle = active ? '#5b48e9' : visited ? '#58ae93' : nearby ? '#a496f0' : '#a9b0c7';
    edgeContext.lineWidth = Math.max(1.35, (active ? 2.8 : 1.8) * view.zoom);
    if (isControl(edge)) {
      edgeContext.lineWidth = Math.max(2, 2.8 * view.zoom);
      edgeContext.strokeStyle = active ? '#5b48e9' : visited ? '#269878' : '#8874dc';
    }
    if (edge.id===(gesture?.insertion?.id ?? libraryWire)) {
      edgeContext.strokeStyle='#008764';
      edgeContext.lineWidth=Math.max(4,4*view.zoom);
    }
    edgeContext.stroke(path);
    if (edge.input.startsWith('input_') && end.x - start.x > 76 * view.zoom && view.zoom > .62) {
      drawEdgeLabel(portLabel(edge.input), end.x - 51 * view.zoom, end.y - 12 * view.zoom, nearby);
    }
  }
  if (connecting) {
    const source = endpoint(connecting.source);
    if (source && connecting.point) {
      edgeContext.setLineDash([5, 4]);
      edgeContext.strokeStyle = '#7960ed';
      edgeContext.lineWidth = 2;
      edgeContext.stroke(curve(portPoint(source, 'output', connecting.output ?? 'result'), connecting.point));
      edgeContext.setLineDash([]);
    }
  }
  drawMap();
}

function drawEdgeLabel(label, x, y, nearby) {
  const ctx = edgeContext;
  const zoom = view.zoom;
  ctx.font = '600 ' + (9 * zoom) + 'px monospace';
  const width = ctx.measureText(label).width + 10 * zoom;
  const height = 16 * zoom;
  ctx.fillStyle = nearby ? '#f0ebff' : '#f1f2f8';
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - height / 2, width, height, 4 * zoom);
  ctx.fill();
  ctx.fillStyle = nearby ? '#6d56c4' : '#666e8a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + .5);
}

function drawMap() {
  configureCanvas(minimap, mapContext);
  const width = minimap.clientWidth;
  const height = minimap.clientHeight;
  if (!width || !height) return;
  const bounds = graphBounds();
  const scale = Math.min((width - 22) / bounds.w, (height - 18) / bounds.h, .3);
  const x = (width - bounds.w * scale) / 2 - bounds.x * scale;
  const y = (height - bounds.h * scale) / 2 - bounds.y * scale;
  const top = toWorld({ x: 0, y: 0 });
  const bottom = toWorld({ x: viewport.clientWidth, y: viewport.clientHeight });
  const left = Math.max(3, x + top.x * scale);
  const right = Math.min(width - 3, x + bottom.x * scale);
  const upper = Math.max(3, y + top.y * scale);
  const lower = Math.min(height - 3, y + bottom.y * scale);
  const colors = { blue: '#cbd8fc', mint: '#c4e9db', violet: '#d9ccfb', teal: '#c0e8e9', peach: '#f6d8c6' };
  const nodes = new Map(project.nodes.map(node => [node.id, node]));
  mapContext.lineWidth = 1;
  mapContext.strokeStyle = '#d1d4e5';
  for (const edge of snapshot().edges) {
    if (edge === connecting?.edge) continue;
    if (isControl(edge)) continue;
    const a = nodes.get(edge.source);
    const b = nodes.get(edge.target);
    mapContext.beginPath();
    mapContext.moveTo(x + (a.x + nodeWidth(a)) * scale, y + (a.y + portY(a, 'output', edge.output ?? 'result')) * scale);
    mapContext.lineTo(x + b.x * scale, y + (b.y + portY(b, 'input', edge.input)) * scale);
    mapContext.stroke();
  }
  for (const node of project.nodes) {
    mapContext.fillStyle = colors[types[node.type].color];
    mapContext.beginPath();
    mapContext.roundRect(x + node.x * scale, y + node.y * scale, nodeWidth(node) * scale, nodeHeight(node) * scale, 2);
    mapContext.fill();
  }
  if (left < right && upper < lower) {
    mapContext.strokeStyle = '#b5aaf5';
    mapContext.fillStyle = '#9b86ef12';
    mapContext.beginPath();
    mapContext.roundRect(left, upper, right - left, lower - upper, 4);
    mapContext.fill();
    mapContext.stroke();
  }
}

// Use the very same screen-space Bézier paths as the canvas. Prefer the
// pointer, then the node centre when the user grabbed the title bar.
function insertionAt(node,point) {
  if (!inputs(node).length || !hasOutput(node)) return;
  const graph=project.nodes.includes(node) ? project : {...project,nodes:[...project.nodes,node]};
  const centre=toScreen({x:node.x+nodeWidth(node)/2,y:node.y+nodeHeight(node)/2});
  const candidates=project.edges.filter(e=>e.source!==node.id && e.target!==node.id &&
    !isControl(e) && edgePaths.has(e.id)).reverse();
  edgeContext.save();
  edgeContext.resetTransform();
  try {
    for (const [at,radius] of [[point,10],[centre,Math.max(8,Math.min(38,nodeHeight(node)*.35)*view.zoom)]]) {
      edgeContext.lineWidth=radius*2;
      for (const edge of candidates) {
        if (!edgeContext.isPointInStroke(edgePaths.get(edge.id),at.x,at.y)) continue;
        const edges=insertOnWire(graph,edge,node,crypto.randomUUID());
        if (edges) return {id:edge.id,edges};
      }
    }
  } finally { edgeContext.restore(); }
}

function edgeAt(point) {
  edgeContext.save();
  edgeContext.resetTransform();
  edgeContext.lineWidth = 12;
  const edge = [...edgePaths].reverse().find(([, path]) => edgeContext.isPointInStroke(path, point.x, point.y));
  edgeContext.restore();
  return edge?.[0];
}

function setPanMode(mode) {
  panMode = mode;
  viewport.classList.toggle('pan-mode', mode || spacePressed);
  $('pan-mode').classList.toggle('active', mode);
  $('select-mode').classList.toggle('active', !mode);
  $('pan-mode').setAttribute('aria-pressed', mode);
  $('select-mode').setAttribute('aria-pressed', !mode);
}

function useOutput(element, point) {
  const source = element.closest('.node')?.dataset.id ?? element.closest('.group-box').dataset.group;
  const output = element.dataset.port === 'result' ? undefined : Number(element.dataset.port);
  connecting = { source, output, point };
  updateMarks();
}

function useInput(element) {
  if (!connecting) {
    const edge = inputEdge(element);
    if (edge) selectEdge(edge.id);
    else showToast('Start from an output port.');
    return;
  }
  const target = element.closest('.node')?.dataset.id ?? element.closest('.group-box').dataset.group;
  const { source, edge, output } = connecting;
  const input = element.dataset.port;
  connecting = undefined;
  if (edge?.target === target && edge.input === input) {
    updateMarks();
    return;
  }
  const occupied=inputEdge(element);
  const next = { id: edge?.id ?? occupied?.id ?? crypto.randomUUID(), source, target, input };
  if (output !== undefined) next.output = output;
  const {edges,error}=planConnection(project,next,edge);
  if (error) {
    showToast(error);
    updateMarks();
    return;
  }
  const from = endpoint(source);
  const to = endpoint(target);
  if (to.type === 'foreach' && !to.config.fields.length) discoverFields(to, source);
  if (to.type === 'branch' && from.config.structured && !edges.some(e => e.source === target) &&
      JSON.stringify(to.config.responses) === '["YES","NO"]') {
    to.config.responses = [...from.config.responses];
  }
  if (occupied && selectedEdge===occupied.id) selectedEdge=next.id;
  project.edges=edges;
  renderNodes();
  positionGroups();
  renderInspector();
  changed();
}

function inputEdge(port) {
  const target = port.closest('.node')?.dataset.id ?? port.closest('.group-box').dataset.group;
  return project.edges.find(edge => edge.target === target && edge.input === port.dataset.port);
}

function dropWire(target) {
  const edge = connecting.edge;
  const node = target?.closest('.node, .group-box');
  let input = target?.closest('.port.input');
  if (node && !target.closest('.port')) {
    const ports = node.querySelectorAll('.port.input');
    if (ports.length === 1) input = ports[0];
    else if (ports.length > 1) showToast('Drop the wire on a specific input.');
  }
  if (input) {
    useInput(input);
    return;
  }
  connecting = undefined;
  if (edge && target && !node) {
    project.edges = project.edges.filter(item => item !== edge);
    if (selectedEdge === edge.id) selectedEdge = undefined;
    renderNodes();
    renderInspector();
    changed();
    return;
  }
  updateMarks();
}

function editNodeText(text) {
  const id = text.closest('.node').dataset.id;
  if (selectedNode !== id) selectNode(id);
  text.readOnly = false;
  text.focus({ preventScroll: true });
}

world.addEventListener('dblclick', event => {
  if (panMode || spacePressed) return;
  const text = event.target.closest('.node')?.querySelector('.node-text');
  if (text?.readOnly && !event.target.closest('.port')) editNodeText(text);
});

world.addEventListener('focusout', event => {
  if (event.target.matches('.node-text')) event.target.readOnly = true;
});

world.addEventListener('change', event => {
  if (event.target.matches('.node-text')) finishTextEdit();
});

world.addEventListener('input', event => {
  const text = event.target;
  if (!text.matches('.node-text')) return;
  const node = nodeById(text.closest('.node').dataset.id);
  setNodeText(node, text.value);
  if (selectedNode === node.id) {
    $('inspector-body').querySelector('[data-setting="text"]').value = text.value;
  }
  changed();
});

viewport.addEventListener('pointerdown', event => {
  if (gesture) return;
  if (event.button !== 0 && event.button !== 1) return;
  if (event.target.closest('.canvas-controls, .minimap, .reuse-control, .node-browse, audio, .mic-controls, #create-group, .group-run')) return;
  if (event.target.matches('.node-text:not([readonly])')) return;
  if (document.activeElement.matches('.node-text')) document.activeElement.blur();
  const point = canvasPoint(event);
  const port = event.target.closest('.port');
  const nodeElement = event.target.closest('.node');
  const box = event.target.closest('.group-box');
  const additive = event.shiftKey || event.metaKey || event.ctrlKey;
  const start = { pointerId: event.pointerId, point, moved: false };
  if (panMode || spacePressed || event.button === 1) {
    gesture = { ...start, kind: 'pan', x: view.x, y: view.y };
  } else if (port?.classList.contains('output')) {
    useOutput(port, point);
    gesture = { ...start, kind: 'connect' };
  } else if (port?.classList.contains('input')) {
    const edge = !connecting && inputEdge(port);
    gesture = edge ? { ...start, kind: 'wire', edge } : { ...start, kind: 'input' };
  } else if (box) {
    connecting = undefined;
    const group = project.groups.find(item => item.id === box.dataset.group);
    selectNodes(group.nodeIds, false, group.id);
    gesture = { ...start, kind: 'group', group, items: group.nodeIds.map(id => dragItem(nodeById(id))) };
  } else if (nodeElement) {
    const node = nodeById(nodeElement.dataset.id);
    connecting = undefined;
    if (additive) {
      event.preventDefault();
      const ids = new Set(selection);
      if (ids.has(node.id)) ids.delete(node.id);
      else ids.add(node.id);
      selectNodes(ids);
      return;
    }
    selectNode(node.id);
    if (event.target.closest('.preview-text, .combined-text')) return;
    gesture = { ...start, kind: 'node', node, items: [dragItem(node)] };
  } else {
    connecting = undefined;
    const edgeId = edgeAt(point);
    const edge = project.edges.find(item => item.id === edgeId);
    gesture = edge ? { ...start, kind: 'wire', edge } : { ...start, kind: 'marquee', base: additive ? [...selection] : [] };
    updateMarks();
  }
  if (gesture.kind === 'wire' || gesture.kind === 'marquee') viewport.setPointerCapture(event.pointerId);
  if (gesture.kind !== 'input' && gesture.kind !== 'connect') event.preventDefault();
});

function dragItem(node) {
  return { node, x: node.x, y: node.y, element: world.querySelector('[data-id="' + node.id + '"]') };
}

window.addEventListener('pointermove', event => {
  if (!gesture || event.pointerId !== gesture.pointerId) return;
  const point = canvasPoint(event);
  const dx = point.x - gesture.point.x;
  const dy = point.y - gesture.point.y;
  if (Math.hypot(dx, dy) > 4) gesture.moved = true;
  if (!gesture.moved) return;
  if (gesture.kind === 'wire') {
    const edge = gesture.edge;
    gesture.kind = 'connect';
    connecting = { source: edge.source, output: edge.output, edge, point };
    updateMarks();
    return;
  }
  if (gesture.kind === 'connect' && connecting) connecting.point = point;
  if (gesture.kind === 'pan') {
    fitOnResize = false;
    view.x = gesture.x + dx;
    view.y = gesture.y + dy;
    viewport.classList.add('dragging');
  }
  if (gesture.kind === 'marquee') {
    const x = Math.min(gesture.point.x, point.x);
    const y = Math.min(gesture.point.y, point.y);
    const rect = $('marquee');
    rect.hidden = false;
    Object.assign(rect.style, { left: x + 'px', top: y + 'px', width: Math.abs(dx) + 'px', height: Math.abs(dy) + 'px' });
    const a = toWorld({ x, y });
    const b = toWorld({ x: x + Math.abs(dx), y: y + Math.abs(dy) });
    const hits = project.nodes.filter(node => node.x < b.x && node.y < b.y &&
      node.x + nodeWidth(node) > a.x && node.y + nodeHeight(node) > a.y);
    selectNodes([...gesture.base, ...hits.map(node => node.id)]);
    return;
  }
  if (gesture.items) {
    fitOnResize = false;
    for (const { node, x, y, element } of gesture.items) {
      node.x = clampCoordinate(x + dx / view.zoom);
      node.y = clampCoordinate(y + dy / view.zoom);
      element.style.left = node.x + 'px';
      element.style.top = node.y + 'px';
    }
    positionGroups();
    if (gesture.kind==='node') {
      gesture.insertion=insertionAt(gesture.node,point);
      gesture.items[0].element.classList.toggle('wire-insert',!!gesture.insertion);
    }
    viewport.classList.add('dragging');
  }
  draw();
});

function endGesture(event, cancelled = false) {
  if (!gesture || event.pointerId !== gesture.pointerId) return;
  const ended = gesture;
  gesture = undefined;
  viewport.classList.remove('dragging');
  const target = document.elementFromPoint(event.clientX, event.clientY);
  const input = target?.closest('.port.input');
  if (ended.kind === 'wire' && !cancelled) {
    selectEdge(ended.edge.id);
  } else if (ended.kind === 'connect' && connecting) {
    if (cancelled) {
      connecting = undefined;
      updateMarks();
    } else if (ended.moved) {
      dropWire(target);
    } else {
      connecting.point = undefined;
      updateMarks();
    }
  } else if (ended.kind === 'input' && input && !cancelled) {
    useInput(input);
  } else if (ended.kind === 'marquee') {
    $('marquee').hidden = true;
    if (!ended.moved && !cancelled) selectNodes(ended.base);
    else updateMarks();
  } else if (ended.kind === 'group') {
    if (ended.moved) changed();
    else if (!cancelled) selectNodes(ended.group.nodeIds, true, ended.group.id);
  } else if (ended.kind === 'node') {
    ended.items[0].element.classList.remove('wire-insert');
    if (ended.moved) {
      if (!cancelled && ended.insertion && viewport.contains(target)) {
        const plan=insertionAt(ended.node,canvasPoint(event));
        if (plan?.id===ended.insertion.id) {
          project.edges=plan.edges;
          renderNodes();
          renderInspector();
        }
      }
      changed();
      draw();
    }
    else if (!cancelled && !target?.matches('.node-text')) selectNode(ended.node.id, true);
  }
}

window.addEventListener('pointerup', event => endGesture(event));
window.addEventListener('pointercancel', event => endGesture(event, true));
viewport.addEventListener('click', event => {
  const box = event.target.closest('.group-box');
  if (box && !event.target.closest('.port')) {
    const group = project.groups.find(item => item.id === box.dataset.group);
    if (event.target.closest('.group-run')) runWorkflow(group);
    else if (event.detail === 0) selectNodes(group.nodeIds, true, group.id);
    return;
  }
  const browse = event.target.closest('.node-browse');
  if (browse) {
    const node = nodeById(browse.closest('.node').dataset.id);
    connecting = undefined;
    selectNode(node.id);
    openBrowser(node, browse.dataset.browse);
    return;
  }
  if (event.detail !== 0) return;
  const port = event.target.closest('.port');
  if (port?.classList.contains('output')) useOutput(port);
  else if (port?.classList.contains('input')) useInput(port);
});
world.addEventListener('keydown', event => {
  if (event.target.matches('.node-text')) {
    if (event.key === 'Escape') event.target.blur();
    if (event.key === 'Enter' && event.target.readOnly) {
      event.preventDefault();
      editNodeText(event.target);
    }
  } else if (event.target.matches('.node') && event.key === 'Enter') {
    selectNode(event.target.dataset.id, true);
  }
});

viewport.addEventListener('wheel', event => {
  if (event.target.closest('.canvas-controls')) return;
  const scrollable = event.target.closest('.node-text, .preview-text, .combined-text');
  if (scrollable && !event.ctrlKey && !event.metaKey && scrollable.scrollHeight > scrollable.clientHeight) return;
  event.preventDefault();
  zoomTo(view.zoom * Math.exp(-Math.max(-120, Math.min(120, event.deltaY)) * .002), canvasPoint(event));
}, { passive: false });

$('select-mode').onclick = () => setPanMode(false);
$('pan-mode').onclick = () => setPanMode(true);
$('zoom-out').onclick = () => zoomTo(view.zoom / 1.2);
$('zoom-in').onclick = () => zoomTo(view.zoom * 1.2);
$('zoom-value').onclick = () => zoomTo(1);
$('fit-view').onclick = $('minimap').onclick = () => { fitOnResize = true; fitView(); };

$('node-search').addEventListener('input', renderLibrary);
$('library-list').addEventListener('click', event => {
  const item = event.target.closest('[data-type]');
  if (item && project) addNode(item.dataset.type);
});
$('library-list').addEventListener('dragstart', event => {
  const item = event.target.closest('[data-type]');
  if (!item) return;
  libraryNode={id:crypto.randomUUID(),type:item.dataset.type,config:types[item.dataset.type].defaults};
  event.dataTransfer.setData('application/x-relay-node', item.dataset.type);
  event.dataTransfer.effectAllowed = 'copy';
});
function clearLibraryWire() {
  viewport.classList.remove('drop-target');
  if (libraryWire) { libraryWire=undefined; draw(); }
}
$('library-list').addEventListener('dragend', () => { libraryNode=undefined; clearLibraryWire(); });
viewport.addEventListener('dragover', event => {
  if (!event.dataTransfer.types.includes('application/x-relay-node')) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'copy';
  viewport.classList.add('drop-target');
  if (libraryNode) {
    const point=canvasPoint(event), pos=toWorld(point);
    libraryNode.x=pos.x-nodeWidth(libraryNode)/2;
    libraryNode.y=pos.y-nodeHeight(libraryNode)/2;
    const id=insertionAt(libraryNode,point)?.id;
    if (id!==libraryWire) { libraryWire=id; draw(); }
  }
});
viewport.addEventListener('dragleave', event => {
  if (!viewport.contains(event.relatedTarget)) clearLibraryWire();
});
viewport.addEventListener('drop', event => {
  const type = event.dataTransfer.getData('application/x-relay-node');
  if (!Object.hasOwn(types, type)) return;
  event.preventDefault();
  clearLibraryWire();
  addNode(type, toWorld(canvasPoint(event)));
});

function updatePanels() {
  $('toggle-library').setAttribute('aria-expanded', layout.classList.contains('show-library'));
  $('toggle-inspector').setAttribute('aria-expanded', layout.classList.contains('show-inspector'));
}

$('toggle-library').onclick = () => {
  if (layout.classList.toggle('show-library')) layout.classList.remove('show-inspector');
  updatePanels();
};
$('toggle-inspector').onclick = () => {
  if (layout.classList.toggle('show-inspector')) layout.classList.remove('show-library');
  updatePanels();
};
$('close-inspector').onclick = () => {
  layout.classList.remove('show-inspector');
  updatePanels();
};

function renderProjectTitle() {
  $('workflow-title').textContent = project.name;
  $('workflow-description').textContent = project.description;
  $('workflow-description').hidden = !project.description;
  document.title = project.name + ' — Relay';
}

$('rename-button').onclick = () => {
  $('rename-input').value = project.name;
  $('description-input').value = project.description;
  $('rename-dialog').showModal();
  $('rename-input').select();
};
$('cancel-rename').onclick = () => $('rename-dialog').close();
$('rename-form').onsubmit = event => {
  event.preventDefault();
  const name = $('rename-input').value.trim();
  if (!name) return;
  project.name = name;
  project.description = $('description-input').value.trim();
  $('rename-dialog').close();
  renderProjectTitle();
  changed();
};

const projectsDialog = $('projects-dialog');
let projectBusy = false;

function projectError(message = '') {
  $('project-error').hidden = !message;
  $('project-error').textContent = message;
}

let selectedFolder=null;
const folderFilter=$('workflow-folder');
folderFilter.onchange=()=>{
  selectedFolder=folderFilter.selectedIndex===0?null:folderFilter.value;
  showProjects();
};
async function organizeProjects(change,next=selectedFolder) {
  if (projectBusy || running) return;
  projectBusy=true;
  try {
    await api('folders','POST',change);
    selectedFolder=next;
  } catch(error) {
    projectError(error.message);
    return;
  } finally { projectBusy=false; }
  await showProjects();
}
$('new-folder').onclick=()=>{
  const name=prompt('New workflow folder name')?.trim();
  if (name) organizeProjects({action:'create',name},name);
};
$('remove-folder').onclick=()=>{
  if (selectedFolder && confirm('Remove “'+selectedFolder+'”? Its workflows will move to Unfiled.'))
    organizeProjects({action:'remove',name:selectedFolder},null);
};
$('project-list').onchange=event=>{
  const select=event.target.closest('[data-move-project]');
  if (!select) return;
  const name=select.value;
  select.value=select.dataset.previous;
  organizeProjects({action:'move',name,file:select.dataset.moveProject});
};
let pendingImport;
async function showProjects() {
  if (capture) return showToast('Stop recording before opening another project.');
  if (running || projectBusy) return;
  projectError();
  $('projects-heading').textContent = 'Projects';
  $('project-browser').hidden = false;
  $('create-project').hidden = true;
  pendingImport = undefined;
  $('export-workflow').disabled = $('save-now').disabled = $('save-as').disabled = !project;
  if (!projectsDialog.open) projectsDialog.showModal();
  const list = $('project-list');
  list.textContent = 'Loading projects…';
  try {
    if (project && savedVersion !== saveVersion) { queueSave(); await saveQueue; }
    const { projects, root, folders=[] } = await api('projects');
    const memberships=new Map(folders.flatMap(f=>f.files.map(file=>[file,f.name])));
    if (selectedFolder && !folders.some(f=>f.name===selectedFolder)) selectedFolder=null;
    const options=value=>['',...folders.map(f=>f.name)].map(name=>
      '<option value="'+escape(name)+'"'+(name===value?' selected':'')+'>'+escape(name||'Unfiled')+'</option>').join('');
    folderFilter.innerHTML='<option>All workflows</option>'+options(selectedFolder);
    $('remove-folder').hidden=!selectedFolder;
    const visible=projects.filter(item=>selectedFolder===null || (memberships.get(item.file)||'')===selectedFolder);
    $('project-root').textContent = 'Local folder · ' + root;
    list.innerHTML = visible.map(item => {
      const folder=memberships.get(item.file)||'';
      const move=item.revision && folders.length ? '<select aria-label="Move '+escape(item.name)+' to folder" data-move-project="'+escape(item.file)+'" data-previous="'+escape(folder)+'">'+options(folder)+'</select>' : '';
      const current = item.file === currentFile;
      if (current && project) {
        item.count = project.nodes.length;
        item.name = project.name;
      }
      const label = item.unavailable ? 'Unavailable' : current ? 'Current' : 'Open';
      const count = item.unavailable ? '' : ' · ' + item.count + (item.count === 1 ? ' node' : ' nodes');
      const title = item.revision ? 'Delete ' + item.name : 'Unsaved starter workflow';
      const remove = '<button class="icon-button project-delete" title="' + escape(title) +
        '" aria-label="' + escape(title) + '" data-delete-project="' + escape(item.file) +
        '" data-revision="' + escape(item.revision || '') + '"' + (item.revision ? '' : ' disabled') +
        '>' + inlineIcon('trash') + '</button>';
      return '<div class="project-entry"><button class="project-row" data-project="' + escape(item.file) + '"' +
        (current ? ' aria-current="true" disabled' : item.unavailable ? ' disabled' : '') + '>' +
        inlineIcon('workflow') + '<span><strong>' + escape(item.name) + '</strong><small>' +
        escape(item.file) + count + '</small></span><b>' + label + '</b></button>' + move + remove + '</div>';
    }).join('') || '<p class="project-note">No workflows here. Select All workflows and use the dropdown beside a workflow to move it here.</p>';
  } catch (error) {
    list.textContent = '';
    projectError(error.message);
  }
}

function showProjectForm(copy) {
  projectError();
  $('project-browser').hidden = true;
  $('create-project').hidden = false;
  $('create-project').dataset.mode = copy ? 'copy' : 'new';
  $('projects-heading').textContent = copy ? 'Save project as' : 'New project';
  $('create-submit').textContent = copy ? 'Save copy' : 'Create project';
  $('project-note').textContent = copy
    ? 'Open a copy with the same nodes, connections and sub-workflows. Both projects will reference the same local files and folders.'
    : 'Start with an empty canvas. Changes will save automatically in a new .relay.json file.';
  $('project-name').value = copy ? project.name.slice(0, 65) + ' copy' : '';
  $('project-name').select();
}

async function projectAction(action, file, revision) {
  if (projectBusy || running) return;
  projectBusy = true;
  projectError();
  $('project-browser').inert = $('create-project').inert = $('close-projects').disabled = true;
  try {
    if (project) {
      if (action === 'save' && savedVersion === saveVersion) saveVersion++;
      queueSave();
      const error = await saveQueue;
      if (error && action !== 'copy') throw error;
    }
    if (action === 'delete') {
      await api('project?project=' + encodeURIComponent(file), 'DELETE', { revision });
      if (file === currentFile) {
        location.replace('/');
        return;
      }
    } else if (action === 'save') {
      if (projectsDialog.open) projectsDialog.close();
      showToast('Saved ' + currentFile);
      return;
    } else if (action === 'open') {
      await api('project' + projectQuery(file));
    } else {
      const name = $('project-name').value.trim();
      if (!name) throw new Error('Enter a project name.');
      if (action === 'import' && !pendingImport) throw Error('Select a workflow file first.');
      const graph = action === 'import' ? pendingImport : action === 'copy' ? snapshot() : { description: '', nodes: [], edges: [], groups: [] };
      const created = await api('projects', 'POST', { ...graph, name });
      file = created.file;
      if (selectedFolder) {
        try { await api('folders','POST',{action:'move',file,name:selectedFolder}); }
        catch(error) { alert('Workflow saved in Unfiled. '+error.message); }
      }
    }
    if (action !== 'delete') location.replace('/' + projectQuery(file) + (action === 'open' && !$('form').hidden ? '#form' : ''));
  } catch (error) {
    projectError(error.message);
    return;
  } finally {
    projectBusy = false;
    $('project-browser').inert = $('create-project').inert = $('close-projects').disabled = false;
  }
  if (action === 'delete') await showProjects();
}

$('export-workflow').onclick = () => {
  if (!project || running || projectBusy) return;
  projectError();
  try {
    const graph=transferGraph(snapshot(),$('clear-paths').checked);
    const blob=new Blob([JSON.stringify(graph)+'\n'],{type:'application/json'});
    if (blob.size>2*1024*1024) throw Error('Workflow exceeds the 2 MB import limit.');
    const url=URL.createObjectURL(blob);
    const link=document.createElement('a');
    link.href=url;
    link.download=importName(graph.name,[])+'.relay.json';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  } catch(error) { projectError(error.message); }
};
$('import-workflow').onclick = () => $('workflow-file').click();
$('workflow-file').onchange = async event => {
  const file=event.target.files[0];
  event.target.value='';
  if (!file || projectBusy || running) return;
  projectBusy=true;
  $('project-browser').inert=$('close-projects').disabled=true;
  projectError();
  try {
    if (file.size>2*1024*1024) throw Error('Workflow exceeds the 2 MB limit.');
    const {graph,warnings}=await api('import-preview','POST',JSON.parse((await file.text()).replace(/^\uFEFF/,'')));
    const {projects}=await api('projects');
    const name=importName(graph.name,projects);
    pendingImport=graph;
    showProjectForm(false);
    $('create-project').dataset.mode='import';
    $('projects-heading').textContent='Import workflow';
    $('create-submit').textContent='Import as new project';
    $('project-note').textContent=graph.nodes.length+' nodes · '+graph.edges.length+' connections. Review paths, scripts and permissions before running. Importing does not run this workflow.';
    if (warnings.length) $('project-note').textContent+=' Review before running. '+warnings.join(' • ');
    $('project-name').value=name;
    $('project-name').select();
  } catch(error) {
    projectError(error instanceof SyntaxError ? 'Invalid JSON. Choose a Relay workflow file.' : error.message);
  } finally {
    projectBusy=false;
    $('project-browser').inert=$('close-projects').disabled=false;
  }
};
$('projects-button').onclick = showProjects;
$('close-projects').onclick = () => projectsDialog.close();
projectsDialog.oncancel = event => { if (projectBusy) event.preventDefault(); };
$('back-projects').onclick = showProjects;
$('new-project').onclick = () => showProjectForm(false);
$('save-as').onclick = () => showProjectForm(true);
$('save-now').onclick = () => projectAction('save');
$('project-list').onclick = event => {
  const remove = event.target.closest('[data-delete-project]');
  if (remove) {
    const file = remove.dataset.deleteProject;
    const name = remove.closest('.project-entry').querySelector('strong').textContent;
    const reset = file === originalFile ? '\nThe starter workflow will return.' : '';
    if (confirm('Permanently delete “' + name + '” (' + file + ')?\n\nOnly the workflow file will be deleted. Referenced files and outputs will remain.' + reset)) {
      projectAction('delete', file, remove.dataset.revision);
    }
    return;
  }
  const row = event.target.closest('[data-project]');
  if (row) projectAction('open', row.dataset.project);
};
$('create-project').onsubmit = event => {
  event.preventDefault();
  projectAction(event.currentTarget.dataset.mode);
};

async function browseDirectory(path) {
  const state = browserState;
  const request = ++state.request;
  const entries = $('path-entries');
  entries.innerHTML = '<div class="empty">Loading folder…</div>';
  try {
    const folder = await api('browse?path=' + encodeURIComponent(path));
    if (browserState !== state || request !== state.request) return;
    state.path = folder.path;
    state.parent = folder.parent;
    $('path-location').value = folder.path;
    $('path-up').disabled = folder.path === folder.parent;
    entries.innerHTML = folder.entries.filter(entry => state.kind === 'file' || entry.kind === 'folder').map(entry =>
      '<button class="path-entry" data-path="' + escape(entry.path) + '" data-kind="' + entry.kind + '">' +
      inlineIcon(entry.kind) + escape(entry.name) +
      (entry.kind === 'folder' ? inlineIcon('chevron-right', 'entry-arrow') : '') + '</button>').join('') ||
      '<div class="empty">This folder has no matching entries.</div>';
  } catch (error) {
    if (browserState === state && request === state.request) entries.innerHTML = '<p class="path-error">' + escape(error.message) + '</p>';
  }
}

async function openBrowser(node, kind) {
  const dialog = $('path-dialog');
  browserState = { node, kind, path: '.', parent: '.', request: 0 };
  $('path-heading').textContent = 'Choose a local ' + kind;
  $('use-path').textContent = 'Use ' + kind;
  $('path-location').value = node.config.path || '.';
  dialog.showModal();
  const currentPath = node.config.path;
  const directory = kind === 'folder' ? currentPath :
    currentPath.slice(0, Math.max(currentPath.lastIndexOf('/'),currentPath.lastIndexOf('\\')) + 1);
  await browseDirectory(directory || '.');
}

async function usePath() {
  const state = browserState;
  const button = $('use-path');
  button.disabled = true;
  try {
    const result = await api('path', 'POST', { kind: state.kind, path: $('path-location').value });
    if (state !== browserState) return;
    if (state.node.onPick) {
      state.node.onPick(result.absolutePath);
      $('path-dialog').close();
      return;
    }
    if (state.node.type === 'attachment') {
      if (!chatPaths.some(item=>item.path===result.absolutePath)) chatPaths.push({kind:state.kind,path:result.absolutePath});
      $('path-dialog').close();
      renderChat();
      return;
    }
    state.node.config.path = result.path;
    if (state.node.type === state.kind) pathCache.set(state.node, result);
    $('path-dialog').close();
    renderInspector();
    refreshNode(state.node);
    if (!$('form').hidden) {
      const row = $('form-fields').querySelector('[data-form-node="' + state.node.id + '"]');
      row.querySelector('[data-setting="path"]').value = result.path;
      formResult = runNotice = undefined;
      renderFormStatus();
    }
    changed();
  } catch (error) {
    if (state === browserState) {
      $('path-entries').querySelector('.path-error')?.remove();
      $('path-entries').insertAdjacentHTML('afterbegin', '<p class="path-error">' + escape(error.message) + '</p>');
    }
  } finally {
    button.disabled = false;
  }
}

$('path-entries').addEventListener('click', event => {
  const entry = event.target.closest('.path-entry');
  if (!entry || !browserState) return;
  if (entry.dataset.kind === 'folder') browseDirectory(entry.dataset.path);
  else {
    $('path-location').value = entry.dataset.path;
    $('path-entries').querySelector('.selected')?.classList.remove('selected');
    entry.classList.add('selected');
  }
});
$('path-entries').addEventListener('dblclick', event => {
  if (event.target.closest('.path-entry[data-kind="file"]')) usePath();
});
$('path-up').onclick = () => browseDirectory(browserState.parent);
$('path-home').onclick = () => browseDirectory('~');
$('path-go').onclick = () => browseDirectory($('path-location').value);
$('path-location').addEventListener('keydown', event => {
  if (event.key === 'Enter') browseDirectory(event.currentTarget.value);
});
$('use-path').onclick = usePath;
$('cancel-path').onclick = () => $('path-dialog').close();
$('path-dialog').addEventListener('close', () => { browserState = undefined; });

function formControl(node) {
  const { config, type, id } = node;
  const profile = types[type];
  const label = escape(node.name || profile.name);
  const wired = key => project.edges.some(edge => edge.target === id && edge.input === key);
  const title = inlineIcon(profile.icon, 'node-icon ' + profile.color) + label;
  const primary = html => '<div class="field"><label class="form-label" for="input-' + id + '">' +
    title + '</label>' + html + '</div>';
  if (profile.missing) return primary('<small>Missing node. Configure it in Node Manager.</small>');
  if (type === 'microphone') return primary(microphoneControls(node));
  if (type === 'text') {
    const ports = inputs(node);
    const connected = ports.filter(wired);
    return primary('<textarea id="input-' + id + '" data-setting="text" rows="4" maxlength="32768">\n' +
      escape(config.text) + '</textarea>') +
      (connected.length ? '<small>Keep the connected variables ' + connected.map(p => '$' + p).join(', ') + '.</small>' : '') +
      ports.filter(p => !wired(p)).map(p => '<label class="field"><span>$' + p + '</span><input data-variable="' +
        p + '" value="' + escape(config.values[p]) + '"></label>').join('');
  }
  if (type === 'file' && wired('path')) return primary('<small>Path supplied by the workflow.</small>');
  if (type === 'file' || type === 'folder') {
    return primary('<div class="browse-row"><input id="input-' + id + '" data-setting="path" maxlength="4096" value="' +
      escape(config.path) + '" placeholder="Choose a ' + type + '"><button type="button" class="secondary-button" data-browse="' +
      type + '" aria-label="Browse for ' + label + '">' + inlineIcon('folder') + 'Browse</button></div>');
  }
  let controls;
  if (type === 'save') {
    controls = (wired('folder') ? '' : pathField('Destination folder', 'folder', config.path, 'input-' + id)) +
      field('Filename', 'filename', config.filename, { max: 200 });
  } else if (['moss', 'image-cli'].includes(profile.driver)) {
    controls = ['width', 'height', 'seed'].filter(key => !wired(key)).map(key =>
      field(portLabel(key), key, config[key], { number: true })).join('');
  } else if (['codex', 'antigravity','claude', 'text-cli'].includes(profile.driver)) {
    controls = field('Model', 'model', config.model, { placeholder: profile.model || 'Use default model' });
  } else {
    controls = renderSettings(node);
  }
  return '<div class="form-label">' + title + '</div>' +
    (controls || '<small>This value is calculated from connected inputs.</small>');
}

function renderForm() {
  const nodes = project.nodes.filter(node => node.isInput).sort((a, b) => a.y - b.y || a.x - b.x);
  $('form-fields').innerHTML = nodes.map(node =>
    '<div class="form-input" data-form-node="' + node.id + '">' + formControl(node) + '</div>'
  ).join('') || '<p class="empty"><strong>No inputs selected</strong>In Editor, select one or more nodes and check Input node in the Inspector.</p>';
  updateMicrophones();
  $('form-fields').inert = running;
  renderFormStatus();
}

let formResult;
function renderFormStatus() {
  if ($('form').hidden) return;
  const feedback = $('form-feedback');
  const error = formResult?.steps.find(step => step.status === 'error');
  feedback.classList.toggle('form-error', !running && Boolean(error || runNotice));
  if (running) {
    const status = staleRun() ? 'Waiting for Relay…' : 'Running workflow…';
    if (feedback.textContent !== status) feedback.textContent = status;
  }
  else if (runNotice) feedback.textContent = runNotice.title + '. ' + runNotice.message;
  else if (error) feedback.textContent = error.name + ' · ' + error.message;
  else feedback.textContent = formResult ? 'Workflow completed. See Run history for results.' : '';
}

$('form-fields').addEventListener('click', event => {
  const button = event.target.closest('[data-browse]');
  if (button) openBrowser(nodeById(button.closest('[data-form-node]').dataset.formNode), button.dataset.browse);
});

$('form-fields').addEventListener('input', event => {
  const el = event.target;
  const { setting, variable } = el.dataset;
  if (!setting && !variable) return;
  const node = nodeById(el.closest('[data-form-node]').dataset.formNode);
  if (changeVoice(node,setting,el.value)) {
  } else if (variable) node.config.values[variable] = el.value;
  else if (setting === 'text') {
    // A form edit must never silently remove a wire from the designed workflow.
    const ports = inputs({ ...node, config: { ...node.config, text: el.value } });
    const missing = project.edges.find(edge => edge.target === node.id && !ports.includes(edge.input));
    el.setCustomValidity(missing ? 'Keep $' + missing.input + ' in this text to preserve its connection.' : '');
    if (missing) { el.reportValidity(); return; }
    setNodeText(node, el.value);
  } else node.config[setting] = el.value;
  refreshNode(node);
  formResult = runNotice = undefined;
  renderFormStatus();
  changed();
});

function setTab(tab) {
  if (capture) return showToast('Stop recording before switching views.');
  if (!project) return;
  const editor = tab === 'editor';
  const form = tab === 'form';
  $('editor').hidden = !editor;
  $('history').hidden = tab !== 'history';
  $('form').hidden = !form;
  $('chat').hidden = tab !== 'chat';
  mountPlayers();
  $('run-button').hidden = running;
  layout.classList.toggle('form-mode', form || tab === 'chat');
  layout.classList.remove('show-library', 'show-inspector');
  updatePanels();
  const actions = form ? $('form-actions') : document.querySelector(tab==='chat'?'.conversation-bar':'.top-actions');
  actions.append($('run-button'), $('stop-button'));
  for (const button of document.querySelectorAll('[data-tab]')) {
    const active = button.dataset.tab === tab;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', active);
  }
  history.replaceState(null, '', location.pathname + location.search + (form ? '#form' : tab === 'chat' ? '#chat' : ''));
  if (editor) {
    renderInspector();
    requestAnimationFrame(() => { if (fitOnResize) fitView(); else draw(); });
  } else if (form) renderForm();
  else if (tab === 'chat') renderChat();
  else renderHistory();
}
for (const tab of document.querySelectorAll('[data-tab]')) tab.onclick = () => setTab(tab.dataset.tab);

function stepContent(step) {
  if (step.output === undefined) return step.message;
  if (step.output?.kind === 'json') return JSON.stringify(step.output.value, null, 2);
  return typeof step.output === 'string' ? step.output : JSON.stringify(step.output, null, 2);
}

function isImage(output) {
  return output?.kind === 'file' && (output.mediaType?.startsWith('image/') || /\.(png|jpe?g|gif|webp)$/i.test(output.path));
}

function imageMarkup(output) {
  return '<div class="image-result" data-image-path="' + escape(output.path) + '"><p>Loading image…</p><img alt="Workflow image result" draggable="false" hidden></div>';
}

function stepMarkup(step) {
  const dot = '<i class="status-dot ' + escape(step.status) + '"></i>';
  const preview = isImage(step.output) ? imageMarkup(step.output) : '';
  return '<details class="run-step"><summary>' + dot + '<strong>' + escape(step.name || 'Node') + '</strong> ' +
    '<span class="step-message ' + escape(step.status) + '">' + escape(step.message) + '</span></summary>' +
    preview + '<pre class="step-output">' + escape(stepContent(step)) + '</pre></details>';
}

document.addEventListener('toggle', event => {
  if (!event.target.classList?.contains('run-step') || !event.target.open) return;
  const preview = event.target.querySelector('.image-result[data-image-path]');
  if (preview) loadImage(preview);
}, true);

async function loadImage(preview) {
  const path = preview.dataset.imagePath;
  delete preview.dataset.imagePath;
  const label = preview.querySelector('p');
  const img = preview.querySelector('img');
  try {
    const response = await fetch('/api/image?path=' + encodeURIComponent(path), { headers: relayHeaders });
    if (!response.ok) {
      const result = await response.json().catch(() => ({}));
      throw new Error(result.error || 'Image preview is unavailable.');
    }
    const url = URL.createObjectURL(await response.blob());
    img.onload = () => {
      label.hidden = true;
      img.hidden = false;
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      label.textContent = 'Image preview is unavailable.';
      URL.revokeObjectURL(url);
    };
    img.src = url;
  } catch (error) {
    label.textContent = error.message;
  }
}

function runSteps(run) {
  const reused = run.reused?.length ? '<p class="detail-help">Reused results from ' +
    run.reused.map(name => escape(name)).join(', ') + '.</p>' : '';
  return reused + (run.activity ? '<p class="detail-help">'+escape(run.activity)+'</p>' : '') + run.steps.map(stepMarkup).join('');
}

function renderLog() {
  renderFormStatus();
  $('log-toggle').setAttribute('aria-expanded', logOpen);
  $('log-content').hidden = !logOpen;
  if (running || runNotice) {
    const age = Math.floor((Date.now() - lastContact) / 1000);
    const elapsed = activeStep ? Math.floor((Date.now() - activeStep.started) / 1000) : 0;
    const name = nodeById(activeStep?.id)?.name ?? 'Workflow';
    const duration = Math.floor(elapsed / 60) + ':' + String(elapsed % 60).padStart(2, '0');
    const activity = modelBusy == null ? '' : modelBusy ? ' · Model server busy' : ' · Model server idle';
    $('log-summary').textContent = runNotice?.title ?? (staleRun() ? 'No response from Relay' :
      activeStep ? name + ' · ' + duration + activity : 'Running…');
    const message = runNotice?.message ?? ('Last update from Relay ' + age + 's ago.' +
      (staleRun() ? ' The running state is unconfirmed.' : modelBusy === false ? ' The agent may be using tools or waiting for input.' : ''));
    $('log-content').innerHTML = '<p class="empty">' + escape(message) + '</p>';
    return;
  }
  const last = runs[0];
  const status = last?.status === 'error' ? 'Run failed' : 'Run completed';
  $('log-summary').innerHTML = last
    ? '<i class="status-dot ' + escape(last.status) + '"></i>' +
      (last.groupName ? '<span class="log-group">' + escape(last.groupName) + '</span> · ' : '') + status
    : 'No runs yet';
  $('log-content').innerHTML = last
    ? runSteps(last)
    : '<p class="empty">Run the workflow to see the result from each node.</p>';
}

function renderHistory() {
  $('history').innerHTML = '<div class="history-heading"><h2>Run history</h2></div>' +
    (runs.length ? runs.map((run, index) => {
      const status = run.status === 'error' ? 'Failed' : 'Completed';
      const when = new Date(run.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
      return '<details class="run-record"' + (index === 0 ? ' open' : '') + '><summary><span class="badge ' + escape(run.status) + '">' +
        status + '</span> ' + escape(run.groupName || 'Full workflow') + '<span class="run-time">' +
        escape(when) + '</span></summary>' + runSteps(run) + '</details>';
    }).join('') : '<p class="empty">Your runs will appear here.</p>');
}

const chatKey = 'relay.chats.v1' + projectQuery(currentFile);
const speechKey = chatKey + '.speech';
const speechToggle = $('speak-replies');
try { speechToggle.checked = localStorage.getItem(speechKey) !== 'off'; } catch { /* Use default. */ }
speechToggle.onchange = () => {
  if (!speechToggle.checked) clearPlayback();
  else prepareSpeech();
  try { localStorage.setItem(speechKey,speechToggle.checked ? 'on' : 'off'); }
  catch { showToast('Speech preference applies until reload.'); }
};
const newThread = (messages=[])=>({id:crypto.randomUUID(),messages});
let threads = [newThread()], pendingAsk, chatPaths = [], chatStatus = '';
try {
  const saved = JSON.parse(localStorage.getItem(chatKey));
  if (saved?.length) threads = saved.map(t=>Array.isArray(t)?newThread(t):t);
} catch { /* Start with an empty conversation. */ }
const currentMessages = () => threads[0].messages;
const chatInput = () => project.nodes.find(n=>n.type==='chat');

function saveThreads() {
  try { localStorage.setItem(chatKey,JSON.stringify(threads)); }
  catch { showToast('Browser storage full. This chat may be lost on reload.'); }
  if (!$('chat').hidden) renderChat();
}

function addMessage(role, content, image) {
  currentMessages().push({role,content,image});
  saveThreads();
}

function changeThread(next) {
  if (running || capture) return;
  clearPlayback();
  threads.unshift(next());
  activity = undefined;
  $('activity').hidden = true;
  chatStatus = $('draft').value = '';
  chatPaths = [];
  saveThreads();
}
$('new-thread').onclick = () => changeThread(()=>newThread());
$('threads').onchange = e => changeThread(()=>threads.splice(e.target.selectedIndex,1)[0]);
$('clear-thread').onclick = () => {
  if (confirm('Clear this conversation and start fresh? Native session files, run history and recordings remain on disk.')) {
    changeThread(()=>{ threads.shift(); return newThread(); });
  }
};
for (const [id,kind] of [['attach','file'],['attach-folder','folder']]) {
  $(id).onclick = () => openBrowser({type:'attachment',config:{path:''}},kind);
}

// Drafts are transient. Only successful Chat Output steps enter future prompts.
const drafts = new Map();
let cacheReport = '';

let activity;
const durationLabel = ms => (ms/1000).toFixed(1)+'s';

function setPhase(label) {
  if (!activity || activity.end || activity.phase?.label===label) return;
  const now=performance.now();
  if (activity.phase) activity.phase.end=now;
  activity.phase={label,start:now};
  activity.rows.push(activity.phase);
  drawActivity();
}

function recordTool(source,tool) {
  if (!activity || activity.end) return;
  const key=source+'/'+tool.id;
  const now=performance.now();
  let row=activity.tools.get(key);
  if (!row) {
    if (activity.phase) activity.phase.end=now;
    activity.phase=null;
    row={start:now,label:String(tool.name || 'Tool').slice(0,100),tool:true};
    activity.tools.set(key,row);
    activity.rows.push(row);
  }
  if (tool.done) {
    row.end=now;
    row.duration=tool.duration;
    row.failed=tool.failed;
    activity.tools.delete(key);
    if (!activity.tools.size) setPhase('Waiting for model');
  }
  drawActivity();
}

function drawActivity() {
  const {start,end,phase,rows,tools,summary}=activity;
  const now=end || performance.now();
  const names=Array.from(tools.values(),r=>r.label);
  $('activity-label').textContent=summary || (names.length?'Running '+names.join(', '):phase?.label);
  $('activity-clock').textContent=durationLabel(now-start)+(end?' total':' elapsed');
  const list=$('activity-list');
  const follow=list.scrollHeight-list.clientHeight-list.scrollTop<35;
  list.innerHTML=rows.map(row=>{
    const prefix=row.tool ? (row.failed?'Failed · ':!row.end?'Running · ':row.interrupted?'Interrupted · ':'Done · ') : '';
    return '<li><span>'+escape(prefix+row.label)+'</span><time>'+durationLabel(row.duration ?? (row.end || now)-row.start)+'</time></li>';
  }).join('');
  if (follow) list.scrollTop=list.scrollHeight;
}

function finishActivity(status) {
  activity.end=performance.now();
  for (const row of activity.tools.values()) {
    row.end=activity.end;
    row.interrupted=true;
  }
  const count=activity.rows.filter(r=>r.tool).length;
  activity.summary=[status,activity.firstText!=null && 'First text '+durationLabel(activity.firstText),
    activity.firstAudio!=null && 'First audio '+durationLabel(activity.firstAudio),
    count>0 && count+' tool call'+(count===1?'':'s')].filter(Boolean).join(' · ');
  drawActivity();
  return activity.summary+' · '+$('activity-clock').textContent;
}

function streamReply({source,delta,thinking,timings,phase,tool}) {
  if (tool) return recordTool(source,tool);
  if (phase || thinking) return setPhase(phase || 'Thinking');
  if (delta && activity) {
    activity.firstText ??= performance.now()-activity.start;
    setPhase('Writing reply');
  }
  const log = $('messages');
  const follow = log.scrollHeight - log.clientHeight - log.scrollTop < 60;
  if (delta) {
    let draft = drafts.get(source);
    if (!draft) {
      draft = document.createElement('article');
      draft.className = 'incoming';
      draft.innerHTML = '<strong>Relay</strong>';
      const body=document.createElement('div');
      body.className='reply-body';
      draft.append(body);
      draft.raw='';
      drafts.set(source,draft);
      log.append(draft);
    }
    draft.raw+=delta;
    if (!draft.paint) draft.paint=setTimeout(()=>{
      draft.paint=null;
      if (!draft.isConnected) return;
      draft.lastChild.innerHTML=formatReply(draft.raw);
      if (follow) log.scrollTop=log.scrollHeight;
    },60);
  }
  if (Number.isFinite(timings?.cache_n) && Number.isFinite(timings.prompt_n)) {
    cacheReport = 'KV cache · ' + timings.cache_n + ' tokens reused · ' + timings.prompt_n + ' processed';
    if (Number.isFinite(timings.predicted_per_second)) cacheReport += ' · ' + timings.predicted_per_second.toFixed(1) + ' tokens/s';
  }
  if (timings) $('chat-status').textContent = cacheReport;
}

function renderChat() {
  $('speech-option').hidden = !project.nodes.some(n=>types[n.type].driver==='tts-cli' || n.type==='playback');
  const input = chatInput();
  const log = $('messages');
  $('threads').replaceChildren(...threads.map(t=>new Option(t.messages[0]?.content.slice(0,48) || 'New conversation')));
  for (const id of ['threads','new-thread','clear-thread','attach']) $(id).disabled = running;
  $('attach-folder').disabled = running;
  $('chat-paths').replaceChildren(...chatPaths.map(({kind,path},index)=>{
    const chip=document.createElement('button');
    chip.type='button';
    chip.title=path;
    chip.setAttribute('aria-label','Remove '+kind+' '+path);
    chip.textContent=(kind==='folder'?'Folder · ':'File · ')+path+'  ×';
    chip.onclick=()=>{chatPaths.splice(index,1);renderChat();};
    return chip;
  }));
  $('send').disabled = pendingAsk ? false : running || !input;
  $('send').textContent = pendingAsk ? 'Answer' : 'Send';
  $('chat-status').textContent = pendingAsk ? 'Waiting for your answer' : running ? (activity ? cacheReport : 'Running workflow…') : chatStatus;
  const hint = input ? 'Send a message to run the connected workflow.' : 'Add Chat Input in the editor, connect it to an agent or tool, then connect the result to Chat Output.';
  log.innerHTML = currentMessages().map(m=>'<article class="' + (m.role==='user'?'outgoing':'incoming') +
    '"><strong>' + (m.role==='user'?'You':'Relay') + '</strong>' + (m.role==='user' ? escape(m.content) : '<div class="reply-body">'+formatReply(m.content)+'</div>') +
    (m.image ? imageMarkup({path:m.image}) : '') + '</article>').join('') || '<p class="empty">'+hint+'</p>';
  log.append(...drafts.values());
  log.querySelectorAll('.image-result').forEach(loadImage);
  log.scrollTop = log.scrollHeight;
  const mic = input && project.nodes.find(n=>n.type==='microphone' &&
    microphoneWorkflow(project,n.id).nodes.some(node=>node.id===input.id));
  $('voice').innerHTML = mic ? microphoneControls(mic) : '';
  if (mic) {
    const button=$('voice').querySelector('[data-record]');
    button.title='Space to start or stop recording when the message is empty';
    button.setAttribute('aria-keyshortcuts','Space');
  }
  updateMicrophones();
}

$('draft').onkeydown = event => {
  if (event.key==='Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    if (!$('send').disabled) $('composer').requestSubmit();
  }
};
$('composer').onsubmit = async event => {
  event.preventDefault();
  const message = $('draft').value.trim();
  if (!message || capture || $('send').disabled) return;
  $('draft').value = '';
  if (pendingAsk) {
    const id = pendingAsk;
    pendingAsk = undefined;
    addMessage('user',message);
    try { await api('answer','POST',{id,answer:message}); }
    catch (error) {
      if (running && !pendingAsk) {
        currentMessages().pop();
        pendingAsk = id;
        $('draft').value = message;
        saveThreads();
      }
      showToast(error.message);
    }
  } else {
    const turn = {message,attachments:chatPaths};
    chatPaths = [];
    await runWorkflow(undefined,undefined,turn);
  }
  $('draft').focus();
};

let runController;
async function runWorkflow(group, mic, turn) {
  if (capture) return showToast('Stop recording and wait for it to save before running.');
  if (!project || running) return;
  if (!$('form').hidden) {
    const invalid = $('form-fields').querySelector(':invalid');
    if (invalid) { invalid.reportValidity(); return; }
  }
  if (!group && !mic && !turn) {
    const message = chatInput()?.config.runMessage?.trim();
    if (message && !project.edges.some(e=>e.target===chatInput().id && e.input==='runMessage')) turn = {message};
  }
  const data = turn ? chatWorkflow(snapshot(),chatInput().id) : mic ? microphoneWorkflow(snapshot(),mic.id) : group ? snapshot() : openingWorkflow(snapshot());
  const scope = data.nodes.filter(n => !group || group.nodeIds.includes(n.id));
  const conversational = scope.some(n => ['chat','ask','reply'].includes(n.type));
  if (!turn && scope.some(n => n.type === 'chat' && !data.edges.some(e=>e.target===n.id))) {
    setTab('chat');
    showToast('Write a message or configure a Run message in Chat Input.');
    $('draft').focus();
    return;
  }
  if (conversational || scope.some(n=>n.type==='memory')) {
    data.chat = {...turn,streamAudio:conversational,conversation:threads[0].id,speech:!conversational || speechToggle.checked,history:currentMessages().slice(-100).map(({role,content})=>({role,content:content.slice(0,4000)}))};
    if (mic && scope.some(n=>n.type==='chat') && !$('chat').hidden) {
      data.chat.attachments=chatPaths;
      chatPaths=[];
    }
    chatStatus = cacheReport = '';
  }
  clearPlayback();
  streamedPlayers.clear();
  turnAudioGeneration = audioGeneration;
  activity = conversational ? {start:performance.now(),rows:[],tools:new Map()} : undefined;
  $('activity').hidden = !activity;
  if (activity) setPhase('Starting workflow');
  formResult = undefined;
  running = true;
  updateMicrophones();
  runNotice = undefined;
  lastContact = Date.now();
  const clock = setInterval(() => {
    if (activity) drawActivity();
    renderLog();
    if (activeStep) {
      const element = world.querySelector('[data-id="' + activeStep.id + '"]');
      if (element) markStep(element);
    }
  }, 1000);
  $('projects-button').disabled = true;
  runningGroup = group?.id;
  renderGroups();
  if (!project.nodes.some(node => node.type === 'preview' && (!group || group.nodeIds.includes(node.id)))) logOpen = true;
  if (conversational) {
    prepareSpeech();
    setTab('chat');
  }
  else if ($('form').hidden) setTab('editor');
  $('form-fields').inert = true;
  runController = new AbortController();
  $('run-button').hidden = true;
  $('stop-button').hidden = false;
  renderLog();
  try {

    if (group) {
      const { external } = groupPlan(data, group);
      data.previous = Object.fromEntries([...external].filter(id => latestSteps.get(id)?.status === 'success')
        .map(id => [id, latestSteps.get(id).output]));
    }
    const result = await api(group ? 'run?group=' + encodeURIComponent(group.id) : 'run', 'POST', data, { signal: runController.signal });
    if (conversational) {
      const replies = result.steps.filter(step=>step.status==='success' && nodeById(step.nodeId)?.type==='reply');
      if (replies.length) activity.firstText ??= performance.now()-activity.start;
      result.activity = finishActivity(result.status==='error'?'Failed':'Completed');
      drafts.clear();
      for (const step of replies) addMessage('assistant',stepContent(step),isImage(step.output) ? step.output.path : undefined);
      chatStatus = result.steps.find(s=>s.status==='error')?.message || (replies.length ? cacheReport : result.steps.find(s=>s.noSpeech)?.message || 'Run finished without a Chat Output.');
    }
    if (mic) {
      result.groupId = 'mic-' + mic.id;
      result.groupName = mic.name || 'Microphone';
    }
    if (!conversational || speechToggle.checked) playResults(result.steps, conversational).catch(error=>showToast(error.message));
    if (!group) formResult = result;
    runs = [result, ...runs].slice(0, 15);
    indexRuns();
    for (const node of project.nodes) {
      if (node.type === 'foreach' && !node.config.fields.length && discoverFields(node)) {
        renderNodes();
        if (selectedNode === node.id) renderInspector();
        changed();
      }
    }
    for (const box of world.querySelectorAll('.loop-outline')) {
      const step = latestSteps.get(box.dataset.loop);
      box.querySelector('span').textContent = 'FOR EACH' + (step ? ' · ' + step.message.slice(0, 40) : '');
    }
    if (result.status === 'error') logOpen = true;
    renderPreviews();
    updateCombinedText();
    try {
      localStorage.setItem(storageKey, JSON.stringify(runs));
    } catch {
      showToast('This run is available until the page closes. Browser history storage is full.');
    }
  } catch (error) {
    runNotice = runController.signal.aborted
      ? { title: 'Run stopped', message: 'Cancellation requested. Relay releases its local servers during cleanup.' }
      : { title: 'Run interrupted', message: error.message };
    logOpen = true;
  } finally {
    if (activity && !activity.end) finishActivity(runNotice?.title || 'Stopped');
    drafts.clear();
    clearInterval(clock);
    activeStep = undefined;
    liveSteps.clear();
    runController = undefined;
    running = false;
    updateMicrophones();
    $('form-fields').inert = false;
    $('projects-button').disabled = false;
    runningGroup = undefined;
    renderGroups();
    $('run-button').disabled = false;
    pendingAsk = undefined;
    if (runNotice) chatStatus = runNotice.message;
    if (!$('chat').hidden) renderChat();
    $('run-button').hidden = false;
    $('stop-button').hidden = true;
    renderLog();
    renderHistory();
    updateMarks();
  }
}

$('run-button').onclick = () => {
  const input=chatInput();
  if (!$('chat').hidden && input && !input.config.runMessage?.trim() &&
      !project.edges.some(e=>e.target===input.id) && $('draft').value.trim()) return $('composer').requestSubmit();
  runWorkflow();
};
$('stop-button').onclick = () => { clearPlayback(); runController?.abort(); };
$('log-toggle').onclick = () => { logOpen = !logOpen; renderLog(); };

document.addEventListener('keydown', event => {
  if (!project || document.querySelector('dialog[open]')) return;
  if ((event.metaKey || event.ctrlKey) && ['s', 'o'].includes(event.key.toLowerCase())) {
    event.preventDefault();
    if (running) return showToast('Wait for the run to finish. Edits save automatically.');
    if (event.key.toLowerCase() === 'o') showProjects();
    else if (event.shiftKey) {
      projectsDialog.showModal();
      showProjectForm(true);
    } else projectAction('save');
    return;
  }
  if (!$('chat').hidden) {
    if (event.key!==' ' || event.defaultPrevented || event.isComposing ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const draft=$('draft');
    const button=$('voice').querySelector('[data-record]');
    if (!button) return;
    // Keep keyboard activation on other controls, including Speak replies.
    const target=event.target;
    if (target!==draft && target!==button && !target.matches('[data-tab="chat"]') &&
        (target.isContentEditable || target.closest('input,textarea,select,button,a,summary,audio,video'))) return;
    if (draft.value.length) {
      if (target===button) event.preventDefault();
      return;
    }
    if (button.disabled) return;
    event.preventDefault();
    if (!event.repeat) button.click();
    return;
  }
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
    event.preventDefault();
    runWorkflow();
    return;
  }
  if (event.target.closest('input, textarea, select')) return;
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'g' && !$('editor').hidden && selection.size >= 2) {
    event.preventDefault();
    createGroup();
    return;
  }
  if (event.key === 'Escape' && connecting) {
    connecting = undefined;
    updateMarks();
  } else if (event.key === 'Escape' && !gesture) {
    selectNodes([]);
  }
  if (event.key === 'Delete' && !$('editor').hidden) {
    event.preventDefault();
    removeSelection();
  }
  if (event.code === 'Space' && !event.target.closest('button') && !$('editor').hidden) {
    event.preventDefault();
    spacePressed = true;
    setPanMode(panMode);
  }
});
document.addEventListener('keyup', event => {
  if (event.code === 'Space') {
    spacePressed = false;
    setPanMode(panMode);
  }
});
window.addEventListener('blur', () => {
  if (gesture) {
    if (gesture.kind==='node') gesture.items[0].element.classList.remove('wire-insert');
    if (gesture.items && gesture.moved) changed();
    $('marquee').hidden = true;
    viewport.classList.remove('dragging');
    gesture = undefined;
    connecting = undefined;
    updateMarks();
  }
  spacePressed = false;
  setPanMode(panMode);
});

new ResizeObserver(() => {
  if (!project) return;
  if (fitOnResize) fitView();
  else draw();
}).observe(viewport);

$('inspector-body').addEventListener('click',event=>{
  if (event.target.closest('[data-open-manager]')) $('manage-nodes').click();
});
$('inspector-body').addEventListener('change',event=>{
  if (!event.target.matches('[data-replacement]') || !event.target.value) return;
  const node=nodeById(selectedNode),type=event.target.value;
  event.target.value='';
  if (!node || running || !confirm('Replace with '+types[type].name+'? Settings reset to defaults. Check model capabilities and output format before running.')) return;
  node.name=customName(node);
  node.type=type;
  node.config=structuredClone(types[type].defaults);
  delete node.missingInputs;
  renderNodes();renderInspector();draw();changed();
});

installManager({api,escape,report:showToast,
  browse:(path,onPick)=>openBrowser({config:{path},onPick},'file'),
  async beforeOpen(){
  if (running || capture) throw Error('Finish recording or running before changing definitions.');
  queueSave();
  await saveQueue;
  if (savedVersion!==saveVersion) throw Error('Save project changes before editing definitions.');
},async refresh(){
  await loadCatalog();
  renderLibrary();renderNodes();renderInspector();draw();
  if (!$('form').hidden) renderForm();
}});

async function loadCatalog() {
  const { catalog, errors, bashAvailable, bashEnabled } = await api('agents');
  types.bash.available=bashAvailable===true;
  types.bash.enabled=types.bash.available && bashEnabled===true;
  const next=await api(projectEndpoint);
  for (const [id,type] of Object.entries(types)) if (type.driver || type.missing) delete types[id];
  registerAgents(catalog);
  if(catalog.some(a=>a.enabled && a.piDocker)) void watchPiImage(api);
  if (errors.length) showToast('Check agent definitions. ' + errors.join(' '));
  project = next;
  project.groups ??= [];
  for (const node of project.nodes) {
    if (!Object.hasOwn(types,node.type)) types[node.type]={
      name:'Missing · '+node.type,missing:true,enabled:false,defaults:{},color:'peach',icon:'layers',
      help:'This computer has no definition for '+node.type+'. Its settings and connections are preserved. Add a definition with the same ID or replace this node.'
    };
    if (types[node.type].missing) node.missingInputs=project.edges.filter(e=>e.target===node.id).map(e=>e.input);
  }
}
try {
  await loadCatalog();
  selectedNode = project.nodes.find(node => node.type === 'text' && inputs(node).length)?.id;
  if (selectedNode) selection.add(selectedNode);
  renderProjectTitle();
  renderLibrary();
  renderNodes();
  renderInspector();
  renderLog();
  fitView();
  if (location.hash === '#chat') setTab('chat');
  else if (location.hash === '#form') setTab('form');
} catch (error) {
  saveStatus('Project unavailable', true);
  $('run-button').disabled = true;
  $('rename-button').disabled = true;
  $('canvas-hint').textContent = error.message;
  $('canvas-hint').hidden = false;
}
