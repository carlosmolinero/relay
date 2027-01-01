# Relay

Build and run visual workflows with local programs, AI agents, files, conditional branches and chat. Relay runs a Node.js server on your computer and opens in a browser. The starter workflow needs no AI account or model.

**Experimental software · Use at your own risk**

Relay can run local commands, start servers, modify or delete files, and use substantial memory, disk space and processing power. Workflows, AI agents and third-party tools can produce unexpected results, send data to external services or incur charges. A trusted MCP tool may act outside an agent’s workspace. Relay does not automatically isolate these tools in containers.

Review every workflow, command, folder permission and tool before running it. Use the least access needed, back up important data and keep credentials out of prompts and shared files.

Relay is provided “as is”, without warranty. To the fullest extent permitted by applicable law, the copyright holders and contributors disclaim liability for damages arising from using or being unable to use Relay, including data loss, system damage and financial loss. See sections 15–17 of the GNU AGPLv3. This notice does not exclude liability that cannot lawfully be excluded or limit your rights under the license.

The first launch requires an explicit risk acknowledgment before the editor starts. The browser remembers the current notice on this origin. A revised notice, a different browser or address, or cleared site data prompts again. Declining leaves the interface closed. The acknowledgment stays local. It is not authentication or a substitute for reviewing workflows.

## License

Copyright © 2026 [Carlos Molinero](https://github.com/carlosmolinero). Relay is free software under the [GNU Affero General Public License, version 3 only](LICENSE) (SPDX `AGPL-3.0-only`). You may use, modify and redistribute it under those terms, including commercially. If you modify Relay and let users interact with it remotely over a network, prominently offer those users the corresponding source of your modified version as required by section 13. See [third-party notices and build instructions](THIRD_PARTY.md) and [security guidance](SECURITY.md).

## Quick start

Use Node.js 22 or later. Linux is the tested platform. From a writable checkout, run the following command and open [Relay](http://127.0.0.1:3000). No dependency installation is needed for normal use.

```sh
npm start
```

**All text-to-speech (TTS) and speech-to-text (STT) downloads are optional.** You can use Relay and text chat without any speech models. Install only the models your workflows use. Voice input and spoken replies work independently.

Optional commands include `npm test` for the test suite, `npm run agents` to check the installed definitions and `npm run examples` to copy the [example workflows](examples/workflows) into Projects. The copy command skips existing files. Personal projects, media, model files and local settings are excluded from version control. Review the [contribution and release checklist](CONTRIBUTING.md) before publishing.

## Discover an agent

1. Open **Settings → Discover agents** in the top bar. Choose **Find Codex**, **Find Claude Code** or **Find Gemini CLI**. Clicking Find requests a search for that agent only. Relay checks its configured executable, PATH and common installation directories. It never searches the entire disk, installs anything or runs the candidate. At startup Relay still checks the paths of definitions it already knows about.
2. Review the path or use Browse. Inspect the JSON and click **Check settings**, then **Save locally**. A saved definition is available as a workflow node when you click **Done**. Discovery does not test authentication or tool permissions. Sign in with the CLI separately. Existing definitions are only updated on explicit save.
3. Alternatively, select **Write JSON** or **Import JSON** to add your own trusted text agent. For a minimal example, use the definition ID `my-cli` and replace the executable path below. The CLI must accept the request on stdin and return text on stdout.

```json
{
  "name": "My CLI",
  "driver": "text-cli",
  "command": "/absolute/path/to/agent",
  "args": [],
  "modelFlag": "--model"
}
```

Omit `modelFlag` if unsupported. Relay appends that flag and a model name only when a model is selected. Use `-m` or `--model`. Do not also put `{model}` in the argument array when using this flag.

4. In Settings, choose a **Preferred setup agent** and click **Save preference**. This optional selection is stored under `<agents>/settings/setup.json` in the [user configuration directory](CONFIGURATION.md). Change it or select None to clear it. It is reserved for the proposed setup workflows and has no effect on existing workflows, permissions or MCP trust.

Codex, Claude Code and Antigravity use native adapters. [Gemini CLI](https://geminicli.com/docs/cli/cli-reference/) uses a plain text CLI preset. Use a directly executable program. Windows shell wrappers such as .cmd are not supported by this discovery pass.

See [proposed Docker environments and guided setup](ENVIRONMENTS.md) for the architecture and future workflow designs. Docker is optional. When [Pi Docker isolation](agents/README.md#pi-isolation-with-docker) is enabled, Relay checks its image at startup and automatically builds it if missing or outdated. See **Settings → Pi Docker** for status and retry. Only run trusted checkouts, since Docker builds execute instructions from the repository.

### Claude Code

Install [Claude Code](https://code.claude.com/docs/en/cli-reference), open `claude` in a terminal and check `/status`. Use `/login` if needed. Restart Relay, then add **Agents → Claude Code**. If the executable is missing, use **Settings → Discover agents** to select its path.

Connect Prompt and optionally Context, System instructions and Write folder. The Inspector controls model, reasoning effort, timeout and Text, JSON, File or Image results. For a fixed list of allowed answers use Structured output with Text. File and Image require a writable folder and tools capable of producing the requested file. Image output returns a path to an image created by the agent. Enable **Reuse session** for native conversation continuity in Chat. A new chat or changed permissions starts a separate session.

By default the node offers read tools only. A Write folder enables edits there. Terminal commands also require write access. Web search and URL fetching control Claude's built-in tools separately. Commands and MCP bridges can access other paths and the network. These settings are tool permissions, not operating system isolation. Relay uses noninteractive permissions and explicitly supplies only the locally approved bridges from **Manage nodes → MCP trust** when their corresponding browser or MCP switches are enabled. Claude's own CLI settings and policies may impose further restrictions.

## Setting up another computer

1. Extract the source archive into a writable folder and open a terminal there. Relay has no npm dependencies.
2. Run `npm run agents` to check the configured commands and model files. You can try the starter graph without any models.
3. Install and sign in to the tools you want to use on this computer. For Codex, use your own Codex CLI sign-in. An empty `model` uses that CLI's default.
4. See [Agent configuration](agents/README.md) to add your own commands, change paths or disable unused nodes. Restart Relay and reload the editor after changing JSON.

Only run workflows and local definitions you trust. Local programs run under your account, and a workflow can request file writes. Review Folder nodes, prompts and output paths before running a shared project.

## Node Manager and moving a workflow

Open **Node library → Manage nodes**. **Nodes** lists configurable agents and models. Standard editing, file and logic nodes are built into Relay. A computer with no models can use the editor and non-model workflows. Disable any unused agents, including all local models if you only use Codex.

1. Copy your workflow JSON and any files it references. Model weights, programs, logins, virtual environments and local overrides are separate. On a new machine, install only the programs you need. Re-select absolute input and output paths with Browse.
2. Open **Engines** first. Edit the command for an installed engine or import a reviewed engine JSON. Select **Check settings**, then **Save locally**. For a server you start yourself set the command to JSON `null`.
3. Return to **Nodes**. Edit a bundled agent, duplicate one, import a reviewed agent JSON, or select **Add node**. For a local language model choose an engine, model ID, free port and weight file. Use **Browse** for local weights and an optional matching vision projector. The JSON editor also accepts any supported driver described below. Keep the **definition ID** identical across machines. The display name can change.
4. **Check settings** validates the configuration without running programs. It can flag missing files and executables, but cannot test logins, model quality, GPU support or server responses. **Save locally** applies the definition to the server. Select **Done** to refresh the editor. Reload other open Relay tabs. Test inference with Text → your model → Preview and a short prompt.
5. For a missing definition, the editor shows a dashed placeholder. Its ID, settings, wires, group and input flag survive editing and saving. Restore the original ID and port layout to use it again. Alternatively, select it and choose **Replace node** in the Inspector. Replacement keeps the wires and resets model settings. Candidates accept the connected input names. Verify output type, permissions, structured output and vision before running. A step that reaches an unavailable model fails with an explanation. Independent sub-workflows can still run.

**Disable** hides an agent and prevents execution. **Remove** deletes a local-only definition. **Reset** deletes the override for a bundled definition. Neither removes model files. Engines in use must be reassigned before removal. Edit a definition and use **Export JSON** to share its effective configuration. Check for private paths, credentials and environment variables before sharing. Relay omits the dedicated MCP trust list. Do not import executable definitions you have not reviewed. Workflow JSON alone cannot install agents.

### Custom node categories

Open **Manage nodes → Nodes → Edit**. In **Category**, choose an existing section or type a new one such as **3D models**. Select **Save locally → Done**. The same setting can be added directly to any agent JSON as `"category": "3D models"`. Use the same spelling and capitalization for nodes that belong together.

The library shows a category only when at least one enabled node matches the search. Clear the field to restore the driver default. Use up to 60 characters on one line. The category belongs to the definition on this computer and travels with exported agent JSON. Workflow files keep the same node IDs. Changing the category does not change ports, execution or supported file types.

### Where JSON belongs

Run `node paths.mjs` to print the actual directories for `<agents>`, `<engines>` and `<runtimes>`. See the [configuration standard and migration guide](CONFIGURATION.md) for Windows, macOS and Linux. Older installations must migrate their overrides or set the directory variables before starting this version.

| File | Purpose |
| --- | --- |
| `engines/<id>.json` | Shared local language server launch template |
| `<engines>/<id>.json` | This machine's engine or override, optionally relocated via `RELAY_LOCAL_ENGINES_DIR` |
| `agents/<id>.json` | Bundled node definition |
| `<agents>/<id>.json` | This machine's node or override, optionally relocated via `RELAY_LOCAL_AGENTS_DIR` |
| `agents/services/<id>.json` | Helper servers used by Pi or MOSS |
| `<agents>/services/<id>.json` | Local helper override, also available to bundled agents |
| `*.relay.json` or `relay.project.json` | Graph, node settings, groups, connections and project inputs |

Use lowercase IDs beginning with a letter, followed by letters, digits, underscores or hyphens, up to 64 characters. Use standard JSON with double quotes and no comments. Local files override matching top-level keys. A nested object or array replaces the whole original value. To change only the llama.cpp executable on Windows, for example, put `{"command":"C:/AI/llama.cpp/llama-server.exe"}` in `<engines>/llamacpp.json`. On macOS or Linux use the actual executable path or a command available on PATH. The manager edits the merged JSON and saves differences locally. After manual edits run `npm run agents`, restart Relay and reload the browser.

### Example using llama.cpp

The included [llamacpp engine](engines/llamacpp.json) defines the launch arguments. Add a file named `<agents>/my-model.json` using real paths and a unique model alias.

```json
{
  "name": "My local model",
  "engine": "llamacpp",
  "model": "my-model",
  "modelPath": "~/Models/my-model.gguf",
  "port": 8095,
  "contextSize": 8192,
  "gpuLayers": 0,
  "mode": "direct",
  "timeoutSeconds": 600,
  "startupTimeoutSeconds": 180
}
```

The example starts on CPU. Increase `gpuLayers` according to the installed runtime and available memory. For supported vision models add `"visionPath": "~/Models/mmproj.gguf"`. For an engine with a built-in encoder use `"vision": true`. Paths can use `~/`, absolute paths or paths relative to the definition directory. Prefer absolute paths on the destination machine. The node's Inspector model override changes the request model name, not the weights loaded at startup.

### Defining another engine

For an already running local server, save this as `<engines>/my-server.json`.

```json
{
  "name": "Existing local server",
  "driver": "openai-compatible",
  "command": null,
  "port": 8096,
  "checkModel": true
}
```

Then use `{"name":"My server model","engine":"my-server","model":"actual-server-model-id"}` in a new agent JSON. The engine name alone cannot identify model weights or install a runtime.

- Direct mode requires a loopback HTTP server with `GET /health` and `POST /v1/chat/completions`. With `checkModel: true`, Relay verifies the model ID through `GET /v1/models` before sending the prompt. Turn this on for servers that advertise the configured alias. Give different models distinct ports. A server that does not support alias checks must be verified manually.
- To launch on demand, set `command` to a foreground executable, `args` to separate argument strings, and optionally `env` to a map of string values. Available argument placeholders are `{model}`, `{modelPath}`, `{port}`, `{contextSize}`, `{gpuLayers}` and `{visionPath}`. Optional `visionArgs` are appended when a projector is selected. Model settings override engine defaults. The program must actually listen on the configured port. Relay reuses healthy servers and stops only services it starts, after their final use.
- [Strata](engines/strata.json) uses the installed `strata4 --serve` wrapper. Its launcher determines which weights and port it uses. Changing the model ID alone does not change the wrapper. [The bundled Strata node](agents/strata.json) shows named launchers, the default selection, Pi provider, helper services and the existing Linux Screen option. Omit `screen` for direct child processes. Pi mode requires a matching Pi provider and model on that computer.
- A service JSON contains `url`, `command` or null, optional `args`, `env` and optional Linux `screen`. Use a loopback URL and a foreground command. List helper IDs in `services` for MOSS or `piServices` for Pi. Edit helper files on disk.
- For CLI agents, image generation, speech, transcription, trusted MCP servers and driver-specific fields see the [agent JSON reference](agents/README.md). Local engine templates currently handle compatible language servers. Other protocols still need their own driver or wrapper.

The source ZIP excludes machine-local definitions. Windows paths in these examples describe JSON syntax. Linux-specific launchers, Bash, Screen, GPU backends and process cleanup still need platform-specific support and validation before a full Windows or macOS deployment.

## Recommended models and starting settings

Pick one text backend first. These are conservative starting points for testing a new computer, not memory guarantees or benchmark rankings. The ZIP does not include models. Review licenses before redistributing weights.

| Goal | Start with | Relay settings |
| --- | --- | --- |
| No local model installation | Codex with your own CLI login | Leave Model blank. Use read-only access. Enable Reuse session for chat, and leave it off for independent tasks. |
| Lightweight offline classification or extraction | [Qwen2.5 3B Instruct GGUF](https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF), Q4_K_M | llama.cpp, direct mode, context 4096, GPU layers 0, port 8095. For classification use Structured output with the allowed responses. |
| Offline general text chat | [Qwen2.5 7B Instruct GGUF](https://huggingface.co/Qwen/Qwen2.5-7B-Instruct-GGUF), Q4_K_M | llama.cpp, direct mode, context 8192, GPU layers 0, port 8096. Connect Conversation History for multi-turn chat. |
| Vision on the original Strata setup | Strata 4 with its matching Qwen vision projector | Select the Strata 4 launcher on port 8090. Use Direct for one-off requests or Pi with Reuse session for chat and tools. Confirm the wrapper loads the projector. The two GGUF text examples above cannot interpret images. |
| Local dictation | [faster-whisper](https://github.com/SYSTRAN/faster-whisper) multilingual `small` | Cache the model first. The bundled adapter uses CPU int8 and offline loading. Start with Transcribe, Text, language blank for detection or `es` for Spanish. Try `base` if latency is high. |
| Spoken Spanish replies | Piper with Spanish · DaveFX | Run `npm run setup:piper` and connect Clean Markdown → Piper → Play Audio. |
| Spoken English replies | Phonon with Everly | Connect Chat Output's source to Phonon → Play Audio. Enable Speak replies. Test a short sentence before a long conversation. |
| Image generation on a configured MOSS host | MOSS Turbo | Start at 512 × 512 with a fixed seed for comparisons. Check the encoder service and model preset before increasing resolution. |

For a small local text model, choose **Manage nodes → Add node**, set the ID to `qwen-small`, paste the following JSON and use Browse to select the actual downloaded GGUF. Edit **Engines → llamacpp** first if `llama-server` is outside PATH.

```json
{
  "name": "Qwen small",
  "engine": "llamacpp",
  "model": "qwen-small",
  "modelPath": "~/Models/qwen-small.gguf",
  "port": 8095,
  "contextSize": 4096,
  "gpuLayers": 0,
  "mode": "direct",
  "startupTimeoutSeconds": 180,
  "timeoutSeconds": 300
}
```

Test with Text → Qwen small → Preview. Check memory use and time to first word. If your llama.cpp build supports GPU offload, try increasing GPU layers in small steps and repeat the same prompt. Reduce context size or choose the smaller model if memory pressure or swapping starts. Avoid simultaneous model launches until each works on its own. For chat, direct mode needs explicit conversation history. Pi and Codex can instead resume a native session.

## Remembering MCP trust

1. Open **Manage nodes → MCP trust**. Relay shows the Codex CLI’s current server list, including desktop integrations and disabled entries, plus remembered approvals. Select **Refresh** after changes outside Relay.
2. For a new local stdio server, install the bridge yourself and choose **+ Add MCP server**. Enter a unique name, the executable and one argument per line. **Register in Codex** calls `codex mcp add` for your user account, including sessions outside Relay. Codex can start the program even if you cancel Relay approval. Existing names cannot be overwritten. For remote servers and custom environments use the [Codex MCP guide](https://developers.openai.com/codex/mcp/).
3. Select **Review** beside a server you chose to install. Check the resolved executable, every argument and any runtime directory privately. Cancel if you do not recognize them. The review expires after two minutes.
4. Choose **Trust and remember** to allow all tools on that server without repeated Relay prompts. **Revoke** removes the exception for subsequent runs. Review again if launch settings change. If a previously trusted server is missing, revoke it to clear the stale entry.

Trust is local to the standard Codex node and applies to all its Relay workflows, including imported ones. It does not update global Codex policy or grant trust on another computer. A server without a Relay exception keeps its normal Codex permissions. Revocation does not uninstall or disable a server. MCP tools can run code and access files independently of the Codex workspace setting. The check matches launch settings, not executable contents. Review updates separately. No bridge is trusted merely because it was installed or discovered.

## Projects

Click **Projects** in the top bar or press Ctrl+O (⌘O on Mac). Choose **New project** for an empty canvas, **Save as…** for a copy of the current graph, or **Open** beside a saved project. Changes autosave. **Save** (Ctrl+S) writes immediately, and Ctrl+Shift+S opens **Save as…**.

Use **Projects → + New folder** to organize workflows. Choose **All workflows**, then use the dropdown beside a workflow to move it. New projects, copies and imports go into the selected folder. **Remove folder** returns its workflows to **Unfiled**. These folders are one level deep and stored locally in `.relay/folders.json`. Moving a workflow keeps its filename, bookmarks and chat history intact.

**Import workflow** previews problems before saving a new copy. Missing definitions keep their settings. A node with invalid settings appears as a placeholder with its original data. Select it in the editor and use **Replace node** in the Inspector. Review skipped connections, especially conditions and permissions, before running. The original file stays untouched.

To permanently delete a saved workflow, open **Projects**, click its trash icon and confirm the filename. Referenced files and outputs stay on disk. Deleting the active workflow opens the starter project. Deleting the saved starter restores the built-in example.

The original project stays in `relay.project.json`. New projects use `<name>.relay.json` in the same local directory. Rename edits the display title and leaves the filename unchanged. Each project has a bookmarkable URL and separate browser run history. Copies keep the graph, including sub-workflows, and point to the same files and folders. Change output destinations if the copies need separate outputs.

## Marking project inputs

Select one node, Shift-click several nodes, drag a selection rectangle, or select a sub-workflow header. Toggle **Input node** or **Input nodes** in the inspector. A dash means some selected nodes are marked. Click once to mark them all or twice to clear them. Marked nodes show an **Input** badge. This flag leaves graph execution and wiring unchanged.

Each saved node has a top-level boolean `isInput` alongside `id`, `type`, `name` and `config`. Other apps can read the project JSON and use `project.nodes.filter(node => node.isInput === true)` to find the exposed inputs. Any node type can be marked. Older files without the field default to false.

## Form view

Open **Form** to edit only marked inputs. Labels use the node names. Fields follow their positions from top to bottom and then left to right. Current values are prefilled, and changes autosave to the same project. File and Folder inputs include **Browse**. Use **Run workflow** to execute the full graph without leaving the form. See **Run history** for detailed results.

Bookmark the project URL ending in `#form` to open it directly in this view. The form simplifies the interface and leaves the Editor available. Use **Projects → Save as** for a separate copy before changing a shared template.

## Nodes

Add nodes from the library. Drag from a node's right-hand output port to a left-hand input port, or click the output and then the input. Connecting to an occupied input replaces its wire if the new connection is valid. Drag a compatible node from the canvas or library over a data wire. When the wire turns green, release to insert the node. Join text uses the first free paragraph input. Choose outputs manually for Branch and For Each. Drag an existing wire or its input end to another input to reconnect it. Drop it on empty canvas to disconnect, or press Escape to cancel.

- **Text input** shows the text on the canvas. Double-click to edit, then click away or press Escape to finish. Edits save automatically. For multiple substitutions, use **Add input** in the inspector or type `$input_01` through `$input_99`. Each distinct variable creates a port. A connected value takes precedence over its fallback.
- **Join text** starts with First and Second. Choose **Add input** in the Inspector for more paragraphs (up to 99). Connect each input in the desired order. Disconnect the final input before choosing **Remove last input**. The preview and output separate nonempty paragraphs with one blank line.
- For substitution, use **Text input → Add input** and place the generated variable where the value belongs, for example `Render $input_01`. Existing Combine text nodes still work in older projects.
- **File** and **Folder** nodes have a local picker. Paths inside the project are saved relative to the project. File outputs the absolute path as a plain string by default, including for images. Choose Read as text for UTF-8 contents. Connect a folder to Codex's **Context** port to use it as the working directory.
- **Codex** uses your local CLI sign-in and configuration. Connect a **Folder** to **Write folder** to run Codex with workspace write access in that directory. A different folder connected to **Context** is then passed as a reference path. Disconnect **Write folder** to restore the saved **Workspace access** setting (read only by default) and use the Context folder or project directory as the working directory. For Blender or another MCP integration, connect the MCP server to Codex and name its tool or task in the prompt. Choose **Output type** in the Inspector. **Text** returns the final reply by default. **File** and **Image** require write access and return one local file in that workspace. Connect **Image** to **Preview** for inline PNG, JPEG, GIF or WebP up to 20 MB. Codex must return the absolute path alone, which Relay requests automatically.
  - **Inspector → Permissions → Web search** selects Disabled, Cached (default) or Live. Try Live for a public URL. Search cannot guarantee that a site is accessible.
  - **Internet access for commands** allows outbound shell requests, including sending local data. It defaults to off and works with either workspace setting. Read-only networking needs a Codex version supporting named permission profiles. Existing incompatible Codex sandbox configuration can prevent startup.
  - **Browser automation** controls the [trusted browser bridges](CONFIGURATION.md#codex-browser-automation) on this computer. It defaults to off. Other MCP tools, plugins and web search have separate access.
  - These settings are saved with the workflow. Review imported workflows before running them. Each permission combination uses a separate conversation when session reuse is on.
- **Strata** defaults to **Strata 4** in **Direct model** mode. Connect a prompt and route its text output to Preview or Save result. When a PNG, JPEG, GIF or WebP comes from a File node or image generator, Relay attaches the image to Strata as well as passing its path. This works through Join text, Combine text and numbered text inputs. Plain typed paths alone do not add attachments. Choose **Pi agent** for tools and skills, with an optional Context folder as the working directory. Pi runs with your local permissions and exits after returning its answer. Existing nodes retain their selected launcher.
- **MOSS Turbo** starts the installed MOSS service when needed, explicitly selects the four-step Turbo preset, and returns a local PNG path.
- **Ideogram 4.6** runs the local 12-step text-to-image model using Vulkan. Its PNG files go to `.relay/images/` in the project directory. The bundled profile expects `~/.local/llm-models/ideogram`. Set the local `directory` or `RELAY_IDEOGRAM_DIR` for the checkpoint, Qwen3-VL encoder, and `runtime/sd-cli`. It shares MOSS's `~/.local/llm-models/moss-image/flux2-vae.safetensors`.
- **Preview** shows a connected File immediately in File path mode. PNG, JPEG, GIF and WebP files up to 20 MB appear as images. Other files display their paths. Outputs from generated steps appear after a run. You can also open the execution log to inspect each step.
- **Save result** writes a connected result to the chosen folder. Connect a Folder node or use the inspector's picker. Generated image files are copied, text (including paths from File nodes) is written as-is, and other data is written as JSON. Relay adds a suffix when the filename already exists.

Relay checks local server health before use. It leaves existing services running. For each run it tracks the server processes it starts and releases each after its last scheduled use, including failed or skipped steps. This covers the Strata models, the MOSS service and the configured summarizer and embedder. A sub-workflow counts only its own scheduled steps. Closing the running editor cancels the request if the browser disconnects. Normal server shutdown also triggers cleanup. A forced kill of Relay itself or a separate service started independently by a tool can bypass cleanup.

For an image workflow, choose **Ideogram 4.6** or **MOSS Turbo** from **Image models**. Connect **Text input** or **Join text** to the model's first input, then connect its output to **Preview**, **Save result**, or both. Set the pixel dimensions and seed in the inspector, or connect Text input nodes to the Width, Height, and Seed ports. Width and height must be multiples of 16 with a total of at most 1,048,576 pixels.

The starter workflow renders a sample prompt using local inputs. It runs without a model.

## Quota and comparisons

Under **Logic → Agent Quota**, choose ChatGPT · Codex, Claude Code or Gemini · Antigravity. Sign in with the corresponding local CLI. Relay checks each selected provider once per workflow run, using Codex `account/rateLimits/read`, Claude Code's built-in `/usage` or `agy usage --json`. Use a current CLI with subscription access. These percentages refer to the CLI account's limits. They do not measure API credit balances or every model in a consumer chat app.

The default uses the lowest reported remaining percentage. Choose **5 hours** or **Weekly** to target one window. Hover over the node result for reset times. **Full JSON** includes the reported windows, provider and check time. **Available** is true at or above the configured minimum. Connect it directly to **Only if** or through **NOT** for a fallback. If the limit is unavailable, **Known** is false and Remaining and Available are null. Use Known → NOT for a separate unavailable branch. An unknown value cannot pass a numeric comparison.

**Logic → Compare** accepts two wired inputs or manual values in the Inspector. Wires override manual values. Connect Remaining % to A, choose `>=`, set B to `5` and connect the result to a sub-workflow's Only if input. For the other branch use `<` or invert the result with NOT. Equality, inequality and ordering support numbers, text and ISO dates. A value of `5%` compares as 5.

## If / Else

Add **Logic → If / Else** and connect a Boolean to **If**. In the Inspector, click **+ Add else if** for each additional condition. The arrows move both the condition and its output wires. Optional names label the outputs. Else always stays last.

The first true condition selects its output. Else is selected when every condition is false. Use Compare, Agent Quota’s Available, a logic gate, a Branch output or true/false, yes/no or 1/0. A missing or invalid condition is an error when reached. Upstream nodes still run to supply their inputs. Put expensive work downstream of a route or inside a sub-workflow controlled by **Only if**.

Connect **Value (optional)** to pass the original data to the selected output. Without Value, the selected output emits true. Logic gates and Only if use route selection even when the data is false. For example, connect Chat Input to Value, Claude Available to If and Codex Available to Else if. Wire the three outputs to the Claude, Codex and Strata prompts respectively. Only one agent receives the message.

## Sub-workflows

Shift-click two or more nodes or drag a selection rectangle from empty canvas. Choose **Create sub-workflow** or press Ctrl+G (⌘G on Mac). Hold Space to pan. Drag the box header to move its nodes together. Click the header to rename or ungroup it in the inspector. Each node can belong to one box. Membership stays the same when you move nodes.

To add a new or existing node, select it and choose a box under **Add to sub-workflow** in the inspector. You can also Shift-click several ungrouped nodes to add them together.

To take out one node, click the node and choose **Remove from sub-workflow** in the inspector. Its connections stay intact. The box shrinks around the remaining nodes and disappears when empty.

**RUN** on a box tests its nodes. It reads connected text, files, folders and combinations from outside. For an outside agent, image model or Save result, it uses the latest result in local run history if successful. Run the source first if a result is missing or outdated. **Run workflow** runs the entire graph, including each grouped node once, in dependency order.

## Structured output and branches

Select a model, enable **Structured output** and edit the valid responses. Start with YES and NO or add your own labels. Codex switches to Text and uses JSON Schema. Strata Direct uses a grammar. Pi and other text CLIs receive the choices in their prompt. Relay validates the returned text in all modes. For image generators the button adds a question and a Strata vision classifier connected to the image.

Connect the model to **Logic → Branch**. A new Branch copies the choices when connected. Later edits are independent. Each labeled output passes the matching text along. Matching ignores surrounding whitespace and respects case. Blank, repeated or unmatched choices cause an error. Nodes with any inactive input are skipped, including downstream saves. Keep mutually exclusive paths separate. Try the included branch-example.relay.json project.

## JSON output

For Codex, Strata or a text CLI, select **Output type → JSON** and describe the desired fields in the prompt. This mode is independent of the fixed choices in Structured output. Preview formats the JSON, text inputs receive serialized JSON, and Save result defaults to a .json extension. Strata Direct requests JSON mode. Relay checks JSON syntax for every model and rejects invalid replies before downstream actions. It does not enforce a particular set of keys or field types.

## For Each, File and Collect

Open **Classify files** for a Pi/Strata example. Choose a folder of non-sensitive sample files before running it. For Each takes a JSON array, JSON text, or an object containing a single array. Use **Array path** (for example `data.files`) for nested data. Item passes the current value and Index is zero-based. Use **Detect from last run** or enter field names such as `name_file` or `metadata.type`. Field detection also runs automatically for an empty field list after a successful source run.

Wires define the dashed loop outline. Every node downstream of For Each repeats until Collect. Static inputs outside the loop run once. File uses the connected Path in preference to the picker. Connect a Folder to resolve relative filenames and restrict access to that folder. File returns an absolute path or reads UTF-8 text according to its Output setting.

Collect returns a JSON array of successful results in input order. Place Preview or Save result after Collect for a single combined result. A Preview inside the loop shows its last successful value. Branches with no match on a particular item contribute no entry to that branch's collector. An empty array runs no body nodes and produces an empty collection. Use Collect before starting another loop or combining independent loops. Nested loops are unsupported.

Sequential execution is the default. Parallel mode runs pairs of items, so use independent output filenames and account for memory usage. Stop ends the loop after the current batch on failure. Continue processes later items and exposes successful results, with errors still reported in the run. Owned model servers remain available through their last scheduled use.

For filtered collection, wire the data to **Collect → Value** and a single Branch output to **Collect → Only if**. For example, image-paths-only.relay.json uses the image branch to select resolved paths. Without Only if, all successful values are collected.

Under **Logic**, AND, OR and XOR take two inputs, and NOT takes one. XOR returns true when exactly one input is true. Connect a Branch port, another gate, or a boolean value (true/false, yes/no or 1/0). A matched Branch port counts as true even if its label is NO. Gates emit booleans. Connect the result to Collect’s **Only if** to filter a list. See images-or-vectors.relay.json for an example.

## Connect sub-workflows

On the same canvas drag **Done** on the first box to **Input** on the second. **Run workflow** waits for successful completion of the first box before running nodes in the second. Data wires and input values stay independent. A failed or entirely skipped box blocks its continuation. Combine the two ports with **Only if** to make a conditional sequence. Only if accepts a Branch output or logic gate and defaults to true when unconnected.

The **RUN** button on a box tests that box alone, ignoring its incoming and outgoing control wires. Drag a connection off its input to disconnect it. Try connected-workflows.relay.json and switch YES to NO.

## Microphone silence detection

Empty and silent recordings skip transcription and downstream chat actions. A short energy check ignores quiet frames and isolated clicks. Ambient noise can still trigger transcription. Whisper also uses its built-in voice activity filter.

## Cohere Transcribe 2 Nano

Connect **Microphone** or **File** (File path mode) → **Audio models → Cohere Transcribe 2 Nano** → **Chat Input** or **Preview**. Leave Audio language blank for detection or specify a language such as `en` or `es`. This adapter returns plain text. Use Whisper for translation or SRT.

The [node definition](agents/cohere-nano.json) uses the [GGML conversion](https://huggingface.co/ggml-org/cohere-transcribe-2.0-nano-GGUF) of [Cohere's model](https://huggingface.co/CohereLabs/cohere-transcribe-2.0-nano). The CPU adapter converts audio locally, starts a temporary authenticated loopback server and shuts it down after each run. Long recordings are split near quiet points every 20–25 seconds. Words can be split when there is no pause. The last argument in the JSON sets the CPU thread count.

### Fresh Linux x86-64 setup

From the checkout, use Python 3.12, uv, curl and tar. These commands install a dedicated llama.cpp build under the [standard runtime directory](CONFIGURATION.md). Use a new directory for a fresh install.

```sh
(
  set -eu
  runtime="$(node --input-type=module -e 'import {paths} from "./paths.mjs"; console.log(paths.runtimes)')/cohere-nano"
  test ! -e "$runtime"
  uv venv --python 3.12 "$runtime"
  uv pip install --python "$runtime/bin/python" av==16.1.0
  cd "$runtime"
  base=https://huggingface.co/ggml-org/cohere-transcribe-2.0-nano-GGUF/resolve/b136349f147af4160b079e667e00601eda37a4a8
  curl -fLO "$base/cohere-transcribe-2.0-nano-Q4_K_M.gguf"
  curl -fLO "$base/mmproj-cohere-transcribe-2.0-nano-Q8_0.gguf"
  sha256sum -c <<'HASHES'
06cc8df4a3f2d942a55f90120b2091003933d8d79f5a5daa4e1b77edc3691161  cohere-transcribe-2.0-nano-Q4_K_M.gguf
8d63b09ac86cea21f190e35a3e7dabd0a1357499590fa9c7984c6e72c51ef90c  mmproj-cohere-transcribe-2.0-nano-Q8_0.gguf
HASHES
  curl -fL https://github.com/ggml-org/llama.cpp/releases/download/b13805/llama-b13805-bin-ubuntu-x64.tar.gz -o runtime.tar.gz
  tar -xzf runtime.tar.gz
)
npm run agents
```

Restart Relay and reload the editor. The build and cancellation cleanup were tested on Linux only. Other platforms require a matching llama-server binary, a local override of the `files` map and verification of child process cleanup on cancellation.

## Whisper audio transcription

Open **Whisper transcription** and choose your own sample. Audio recordings are not distributed. Browse for an audio file in **File** (File path mode), connect it to **Whisper** under Audio models, then connect Preview or Save result. Language detection is automatic unless you enter a code such as `es` or `en`. Choose Translate to English for English output. For subtitles, choose SRT and set the Save result filename to `transcript.srt`.

This local setup uses faster-whisper with multilingual Small and CPU INT8. It releases memory when each transcription exits. No server, API key or separate FFmpeg executable is needed. The default timeout is disabled. Install on another Linux machine with uv and Python 3.12 using the following commands. Only setup requires downloading the packages and model.

```sh
runtime="$(node --input-type=module -e 'import {paths} from "./paths.mjs"; console.log(paths.runtimes)')/whisper"
uv venv --python 3.12 "$runtime"
uv pip install --python "$runtime"/bin/python faster-whisper==1.2.1 av==16.1.0
"$runtime"/bin/python -c "from faster_whisper import WhisperModel; WhisperModel('small',device='cpu',compute_type='int8')"
```

Restart Relay after installation. To use different cached weights, override the model in `<agents>/whisper.json`. The source archive excludes the Python environment and weights.

## Microphone

Open **Microphone transcription** or connect **Inputs → Microphone** to Whisper’s Audio input. Press Record and allow microphone access in your browser. Record becomes Stop while recording. Press Stop to save and execute connected steps with their required inputs. The same controls appear in Form when the node is marked as an input. Recording requires a browser with MediaRecorder and microphone permission on localhost.

The latest take is saved by relative path in the project. Each microphone keeps one file per workflow name and node ID in .relay/recordings, limited to 64 MB. A successful new recording replaces the previous take. Include the relevant recording if moving a project to another machine. The source ZIP contains no microphone recordings.

### Chat

**Run workflow** in the chat toolbar starts the same workflow as the editor, including any configured Run message. If Chat Input needs a message and has no incoming wires, the button uses your draft or focuses the empty message box. **Send** starts a conversation turn with your message.

Open **Voice and text chat** and select **Chat**. Enter sends a typed message and Shift+Enter adds a line. To speak, press Record and then Stop. With an empty chat message, press Space once to start recording and again to stop and run. Any draft text disables the shortcut until you clear or send it. Microphone runs Whisper and sends its transcript to Chat Input’s **External text** port. Typed messages start at Chat Input and bypass transcription. Any text source can replace Whisper.

Wire Chat Input → agent Prompt → Chat Output. Connect a Text input, Join text, a file in Read as text mode or another text-producing node to **System instructions**. Strata Direct uses a system message, Pi appends to its system prompt, and Codex uses developer instructions. Generic text CLI agents receive a labeled prefix on stdin. Changed instructions select a separate native session.

For stateless calls, add Conversation History between Chat Input and Prompt. Instructions wired directly to an agent take precedence over those inherited from Conversation History. Older System Instructions nodes open as editable Text inputs. Add Ask User to pause for a typed answer and send that answer to Branch or another step. Use **Attach file** or **Attach folder** below the Chat message box as many times as needed. Click a selected path to remove it. Relay sends validated absolute paths with your message. Agents with file tools can read them within their existing permissions. Strata vision also receives attached images. Replies render Markdown, code, tables and LaTeX equations locally.

Conversations stay in this browser by project filename. Clear removes the current conversation only. Run history and recordings remain separate. Conversation History includes up to 20 previous messages by default (0–100 configurable, first 4,000 characters per message). Direct Strata receives separate roles and a prompt cache request. Reuse depends on a running server. Relay still releases servers it started after their last use. CLI agents receive a transcript.

### Local spoken replies

The voice chat demo uses **Audio models → Phonon** for local English speech. Keep the agent connected directly to Chat Output for formatted replies. Wire a second branch through **Inputs → Clean Markdown → Phonon → Play Audio**. Clean Markdown outputs plain text, keeping link labels, image descriptions and code content. It also works with Piper, Preview and Save result. Streaming Phonon cleans completed sentences as they arrive. Long or incomplete Markdown may wait until the response ends. Choose a voice in the Inspector. Everly is the default. The CPU process exits after generating each WAV. The latest WAV replaces the previous one for this workflow and node.

### Install English and Spanish voices

From the Relay folder with Node.js 22+ and either uv or Python 3.12 with pip, run only the command for each voice model you want. The first download needs internet access. Neither installer requires a Hugging Face account.

```sh
npm run setup:phonon
npm run setup:piper
```

- **Phonon** installs the English 31M model and caches all 20 voices from the [voice catalogue](https://huggingface.co/gradium/phonon-voices). Rerun the command to add UK voices to an existing installation. The dropdown marks each accent as UK or US.
  - **UK** — Alfie, Bryony, Edwin, Elodie-Rose, Freya, Hugh, Imogen, Lottie, Maeve, Pippa, Reuben, Spencer, Teddy, Tilly and Toby.
  - **US** — Everly, Easton, Harper, Hadley and Micah.
- **Piper** installs DaveFX for Spanish. Select **Spanish · DaveFX** in the Voice dropdown.

Restart Relay and refresh the browser. Under **Audio models**, choose the node for your language and select **Inspector → Voice**. Connect the agent to Chat Output and also to **Clean Markdown → speech node → Play Audio**. Ask the agent to respond in the selected language. Each workflow keeps its voice and newly added nodes remember your last choice per model in the same browser.

In Chat, **Speak replies** defaults to on. Unchecking it stops playback and skips speech generation on later turns. The preference is stored in this browser per project. Chat speaks automatically after Send or Stop. Stop speaking interrupts the reply without changing the preference. Starting another recording stops the previous reply.

Each Piper node replaces one WAV under `.relay/recordings` per workflow name. Use Save result to keep a separate copy. Piper exits after each reply.

### Streaming and agent sessions

**Reuse session** appears on Codex and Strata (Pi mode) nodes and in their Inspectors. It defaults off. The spoken chat example enables it for Pi. It only affects chat-connected agent nodes outside loops.

- When checked, the agent receives the Conversation History transcript on the first turn, then resumes its own session with each new prompt. The history count limits the initial transcript, not the agent’s later native history. The agent handles compaction. Turning reuse off uses ephemeral chat turns with the connected Conversation History input. Turning it back on resumes the previous saved session. Use New chat to start fresh.
- Each browser conversation has its own ID. Relay keeps separate agent IDs per node, model, instructions and workspace access under `.relay/sessions`. The separate **Shared Pi memory** checkbox allows the memory tool in Pi chats to read and write Pi’s regular database, including from new chats. With it off, Relay sets MEMORY_DB to a session-specific file or an in-memory store for ephemeral turns. Switching databases does not copy memories or remove content already present in the conversation. This setting only applies to Pi chat runs. Codex stores its native threads through the local Codex CLI. Clearing the browser chat disconnects the session and leaves native files on disk.
- Chat uses Pi JSON events or Codex CLI app-server over stdio. Non-chat runs still use one-shot Pi or Codex exec. Strata Direct uses streamed chat completions for plain Chat Output and requests KV reuse for Conversation History prompts. The server may evict cached tokens. Reusing an agent session preserves context across restarts but cannot keep an unloaded model’s KV cache.
- For live speech, connect the same plain-text agent directly to Chat Output and to Phonon or Piper → Play Audio. You can insert Clean Markdown between the agent and the speech node without losing streaming. Keep the speech nodes outside groups and loops. With Speak replies enabled, complete sentences are synthesized in order during generation. Relay tracks Codex messages separately so a progress update before the answer does not cause the answer to play twice. The final WAV is assembled from those segments. Muting or stopping clears queued playback. Structured and transformed outputs wait for the full result.

### Bash

Bash is hidden and blocked by default. Windows and systems without executable `/bin/bash` also hide the enable option. Existing Bash nodes remain visible in saved workflows for review. In **Settings → Bash execution → Enable Bash**, read the warning, type `ENABLE BASH`, and choose **Accept and enable Bash**. Close Settings to refresh the library. Scripts can execute programs and change or delete files your account can access. Consent is stored in the local agent settings directory and applies to all workflows, including imported ones. Choose **Disable Bash** to revoke it. An imported workflow cannot grant permission.

After enabling Bash, run `npm run examples` to copy **Bash example**, or wire Text → Tools → Bash → Preview. Enter the script in the Inspector. It runs under your local account from the Relay directory. Review scripts in shared workflows before running them.

The **stdin** port passes one literal UTF-8 string without adding a newline. Without a wire it sends empty input. For several values, compose them upstream using Join Text or Combine Text. The default script is `cat`. For uppercase text, try this script.

```bash
tr '[:lower:]' '[:upper:]'
```

The **stdout** port preserves spaces and line endings up to 1 MiB. A failed command or pipeline with a nonzero exit status reports its exit code and stderr and skips dependent nodes. Bash runs with pipefail. The Inspector supports custom timeouts and No timeout. Stop cancels the Bash process group.

### Chat activity

Expand the activity row above the message box to see current phases, tool names, durations and failures. The elapsed time starts when the workflow launches. First text measures arrival of the first visible reply chunk. First audio measures arrival of the first streamed audio segment. Total time ends when the workflow returns, so queued playback can continue afterward. Overlapping tool durations can exceed total elapsed time. The timing summary is saved in browser run history. The activity panel excludes raw reasoning, commands, tool arguments and results.
