import {piImage} from './pi-image.mjs';
import {createHash} from 'node:crypto';
import {discoverAgent} from './discovery.mjs';
import {trustRequest} from './mcp-trust.mjs';
import { stopLocalServer, closeLocalServers } from './services.mjs';
import { createServer } from 'node:http';
import {saveRecording} from './recordings.mjs';
import {readFile} from 'node:fs/promises';
import { organize, deleteProject, listProjects, projectVersion, readProject, saveProject } from './projects.mjs';
import { bashAvailable, bashEnabled, setBashPermission, setupPreference, managerList, manageDefinition, catalog, errors, definitions } from './agents.mjs';
import { prepareImport, readWave, imageType, executeWorkflow, listDirectory, selectPath, validateProject } from './runners.mjs';

const notice=await readFile(new URL('./DISCLAIMER.txt',import.meta.url),'utf8');
const version=createHash('sha256').update(notice.replaceAll('\r\n','\n')).digest('hex');
const files = new Map([
  ['/LICENSE', ['LICENSE', 'text/plain']],
  ['/disclaimer', ['DISCLAIMER.txt', 'text/plain']],
  ['/third-party', ['src/chat-licenses.txt', 'text/plain']],
  ['/src/start.js', ['src/start.js', 'text/javascript']],
  ['/', ['index.html', 'text/html']],
  ['/src/styles.css', ['src/styles.css', 'text/css']],
  ['/src/chat-format.js', ['src/chat-format.js', 'text/javascript']],
  ['/src/chat-vendor.js', ['src/chat-vendor.js', 'text/javascript']],
  ['/src/manager.js', ['src/manager.js', 'text/javascript']],
  ['/src/app.js', ['src/app.js', 'text/javascript']],
  ['/src/workflow.js', ['src/workflow.js', 'text/javascript']],
]);

const port = Number(process.env.PORT ?? 3000);
const root = process.cwd();
const usesPiDocker=()=>[...definitions.values()].some(a=>a.enabled && a.driver==='strata' && a.piDocker);
let running = null;
let questionPending;
let saveQueue = Promise.resolve();

function respond(response, status, data) {
  if (response.destroyed) return;
  if (!response.headersSent) response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(data) + '\n');
}

async function requestJson(request) {
  if (!request.headers['content-type']?.startsWith('application/json')) throw new Error('Expected JSON.');
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 2 * 1024 * 1024) throw new Error('Project exceeds the 2 MB request limit.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

const server = createServer(async (request, response) => {
  const host = request.headers.host;
  if (host !== 'localhost:' + port && host !== '127.0.0.1:' + port) {
    respond(response, 403, { error: 'Open Relay through its localhost address.' });
    return;
  }
  const origin = 'http://' + host;
  const { pathname, searchParams } = new URL(request.url, origin);
  const route = request.method + ' ' + pathname;
  if (route==='GET /notice.json') return respond(response,200,{notice,version});
  if (pathname.startsWith('/api/')) {
    if (request.headers['x-relay'] !== '1' || (request.headers.origin && request.headers.origin !== origin)) {
      respond(response, 403, { error: 'Open Relay through its localhost address.' });
      return;
    }
    if (request.headers['x-relay-notice']!==version) {
      respond(response,428,{error:'Open Relay and acknowledge the current risk notice first.'});
      return;
    }
    try {
      const file = searchParams.get('project') ?? undefined;
      if (route === 'POST /api/answer') {
        const {id,answer} = await requestJson(request);
        if (!questionPending || questionPending.id !== id || typeof answer !== 'string' || !answer.trim()) throw new Error('No matching question.');
        questionPending.resolve(answer.trim());
        questionPending = undefined;
        respond(response,200,{ok:true});
      } else if (route === 'POST /api/recordings') {
        const mime = request.headers['content-type']?.split(';')[0].trim();
        const result = await saveRecording(root, searchParams.get('workflow'), searchParams.get('node'), mime, request);
        respond(response,201,result);
      } else if (route === 'GET /api/pi-image' || route === 'POST /api/pi-image') {
        if (!usesPiDocker()) return respond(response,200,{status:'disabled'});
        if (request.method==='POST') {
          if (request.headers.origin!==origin) throw Error('Use Relay Settings.');
          void piImage.check();
        }
        respond(response,200,piImage.status());
      } else if (route === 'GET /api/setup-agent') {
        respond(response,200,setupPreference());
      } else if (route === 'POST /api/discover-agent' || route === 'POST /api/setup-agent') {
        if (request.headers.origin!==origin) throw Error('Open Settings through Relay.');
        const {id}=await requestJson(request);
        if (running) throw Error('Wait for the current workflow to finish.');
        respond(response,200,route==='POST /api/discover-agent'?discoverAgent(id):setupPreference(id));
      } else if (route === 'POST /api/mcp-trust') {
        if (request.headers.origin!==origin) throw Error('Open MCP trust through Relay.');
        respond(response,200,await trustRequest(await requestJson(request),()=>!!running));
      } else if (route === 'GET /api/manager') {
        respond(response,200,managerList(searchParams.get('kind')));
      } else if (route === 'POST /api/manager') {
        const change=await requestJson(request);
        if (running) throw Error('Wait for the current workflow to finish.');
        respond(response,200,manageDefinition(change));
      } else if (route === 'POST /api/bash-permission') {
        if (request.headers.origin!==origin) throw Error('Open Settings through Relay.');
        const permission=await requestJson(request);
        if (running) throw Error('Wait for the current workflow to finish.');
        respond(response,200,setBashPermission(permission));
      } else if (route === 'POST /api/stop-local') {
        if (request.headers.origin!==origin) throw Error('Use the Relay Inspector.');
        const {type,launcher}=await requestJson(request);
        if (running) throw Error('Wait for the current workflow to finish.');
        respond(response,200,{stopped:await stopLocalServer(type,launcher)});
      } else if (route === 'GET /api/agents') {
        respond(response, 200, { catalog, errors, bashAvailable:bashAvailable(), bashEnabled:bashEnabled() });
      } else if (route === 'POST /api/folders') {
        const change=await requestJson(request);
        const update=saveQueue.then(()=>organize(root,change));
        saveQueue=update.catch(()=>{});
        respond(response,200,await update);
      } else if (route === 'POST /api/import-preview') {
        respond(response,200,prepareImport(await requestJson(request)));
      } else if (route === 'GET /api/projects') {
        respond(response, 200, await listProjects(root));
      } else if (route === 'GET /api/project') {
        const project = await readProject(root, file);
        response.setHeader('ETag', projectVersion(project));
        respond(response, 200, project);
      } else if (route === 'DELETE /api/project') {
        const { revision } = await requestJson(request);
        const deleting = saveQueue.then(() => deleteProject(root, file, revision));
        saveQueue = deleting.catch(() => {});
        respond(response, 200, await deleting);
      } else if (route === 'PUT /api/project' || route === 'POST /api/projects') {
        const project = await requestJson(request);
        const saving = saveQueue.then(() => saveProject(root, project, file, route === 'POST /api/projects', request.headers['if-match']));
        saveQueue = saving.catch(() => {});
        respond(response, 200, await saving);
      } else if (route === 'GET /api/browse') {
        respond(response, 200, await listDirectory(root, searchParams.get('path') ?? '.'));
      } else if (route === 'POST /api/path') {
        const { path, kind } = await requestJson(request);
        if (kind !== 'folder' && kind !== 'file') throw new Error('Choose a file or folder.');
        const picked = await selectPath(root, path, kind);
        respond(response, 200, { path: picked.projectPath, absolutePath: picked.path });
      } else if (route === 'GET /api/audio') {
        const {bytes} = await readWave(root,searchParams.get('path'));
        response.writeHead(200,{'Content-Type':'audio/wav','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(bytes);
      } else if (route === 'GET /api/image') {
        const { path, info } = await selectPath(root, searchParams.get('path'), 'file');
        if (info.size > 20 * 1024 * 1024) throw new Error('Image exceeds the 20 MB preview limit.');
        const bytes = await readFile(path);
        const mime = imageType(bytes);
        if (!mime) throw new Error('The preview supports PNG, JPEG, GIF, and WebP.');
        response.writeHead(200, {
          'Content-Type': mime,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'no-store',
        }).end(bytes);
      } else if (route === 'POST /api/run') {
        if (running) {
          respond(response, 409, { error: 'Another workflow is already running.' });
          return;
        }
        const controller = new AbortController();
        running = controller;
        response.once('close', () => {
          if (!response.writableEnded) controller.abort();
        });
        // Only clients requesting live progress receive newline-delimited events.
        const stream = request.headers.accept === 'application/x-ndjson';
        function writeLine(line) {
          if (response.destroyed || response.writableEnded) return;
          const mime = stream ? 'application/x-ndjson' : 'application/json';
          if (!response.headersSent) response.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
          response.write(line + '\n');
        }
        let active;
        let heartbeat;
        try {
          const body = await requestJson(request);
          const graph = validateProject(body);
          const progress = stream ? (nodeId, status, iteration) => {
            active = status === 'running' ? graph.nodes.find(node => node.id === nodeId) : undefined;
            writeLine(JSON.stringify({ nodeId, status, ...(iteration && {loopId: iteration.loopId, index: iteration.index, total: iteration.total}) }));
          } : undefined;
          heartbeat = setInterval(async () => {
            if (!stream) return writeLine('');
            const node = active;
            const agent = definitions.get(node?.type);
            let busy = null;
            if (agent?.driver === 'strata' && Object.hasOwn(agent.launchers, node.config.launcher)) {
              // This is server-wide activity, not evidence that Pi itself is making progress.
              const { url } = agent.launchers[node.config.launcher];
              try {
                const reply = await fetch(url + '/slots', { redirect: 'error', signal: AbortSignal.timeout(1500) });
                const slots = await reply.json();
                if (reply.ok && Array.isArray(slots) && slots.length && slots.every(s => typeof s.is_processing === 'boolean')) {
                  busy = slots.some(s => s.is_processing);
                }
              } catch { /* Optional endpoint, also unavailable during model startup. */ }
            }
            if (node === active) writeLine(JSON.stringify({ heartbeat: true, busy }));
          }, stream ? 5000 : 20000);
          const chat = {conversation:body.chat?.conversation, speech:body.chat?.speech, message:body.chat?.message, attachments:body.chat?.attachments, attachment:body.chat?.attachment, history:body.chat?.history};
          if (stream && body.chat?.streamAudio) chat.audio = chunk => writeLine(JSON.stringify(chunk));
          if (stream) chat.stream = partial => writeLine(JSON.stringify({partial}));
          if (stream) chat.received = received => writeLine(JSON.stringify({received}));
          if (stream) chat.ask = question => new Promise((resolve,reject) => {
            if (questionPending) return reject(new Error('Ask User needs sequential execution.'));
            const id = crypto.randomUUID();
            const abort = () => reject(controller.signal.reason);
            controller.signal.throwIfAborted();
            controller.signal.addEventListener('abort',abort,{once:true});
            questionPending = {id, resolve: answer => {
              controller.signal.removeEventListener('abort',abort);
              resolve(answer);
            }};
            writeLine(JSON.stringify({question,id}));
          });
          const result = await executeWorkflow(graph, root, searchParams.get('group'), body.previous, controller.signal, progress,chat);
          respond(response, 200, result);
        } finally {
          questionPending = undefined;
          clearInterval(heartbeat);
          running = null;
        }
      } else {
        respond(response, 404, { error: 'Unknown request.' });
      }
    } catch (error) {
      respond(response, error.code === 'STALE_PROJECT' ? 412 : 400, { error: error.message });
    }
    return;
  }

  const file = files.get(pathname);
  if (!file || request.method !== 'GET') {
    response.writeHead(404).end('Not found');
    return;
  }
  try {
    const body = await readFile(new URL(file[0], import.meta.url));
    response.writeHead(200, {
      'Content-Type': file[1] + '; charset=utf-8',
      'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob:; media-src 'self' blob:; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
    }).end(body);
  } catch {
    response.writeHead(500).end('Unable to load the editor');
  }
}).listen(port, '127.0.0.1', () => {
  console.log('Relay is running at http://localhost:' + port);
  if(usesPiDocker()) void piImage.check().then(state=>console.log(state.message));
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close();
    running?.abort();
    closeLocalServers().catch(console.error);
  });
}
