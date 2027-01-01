# Configuring Relay agents

Relay reads one JSON file per agent when the server starts. The filename without `.json` is the permanent node ID in a workflow. Use lowercase letters, digits, hyphens and underscores, starting with a letter. Keep IDs stable when sharing graphs.

## Set up this computer

1. Run `node paths.mjs` from the repository root and create the directory printed under `agents`. This guide calls that directory `<agents>`. See the [configuration standard](../CONFIGURATION.md). A file there with the same name as a bundled file overrides its top-level fields. Arrays and nested objects are replaced as a whole. Set `RELAY_LOCAL_AGENTS_DIR` to use another directory for overrides.
2. For example, put the following in `<agents>/codex.json` to point to a particular Codex executable. Replace the path with your installation, or use just `codex` to search PATH.

   ```json
   {
     "command": "~/.local/bin/codex",
     "model": ""
   }
   ```

3. Use `{"enabled": false}` in a local override to hide an unused agent. Existing nodes remain editable and cannot launch the disabled tool.
4. Run `npm run agents` from the Relay root. This checks configuration, executable paths and declared files. It does not start programs, verify logins, inspect GPU support or download models. Restart `npm start` and refresh the browser after changes. Select a node marked **Needs setup** to see the missing path.

## Add a model

Copy [examples/ollama.json](examples/ollama.json) or [examples/local-image.json](examples/local-image.json) to `<agents>/`. Set the model or checkpoint to one already installed. Use a new filename to create another library node. Put portable definitions in `agents/` when distributing the source. Share the corresponding definition alongside any graph that uses a custom ID.

For a language server you can supply `name`, `engine` and `model` instead of a driver. See the [engine and migration guide](../README.md#node-manager-and-moving-a-workflow). The manager also accepts complete JSON for any driver below.

Every driver-based definition needs a `name` and `driver`. Use `"category": "3D models"` to create or join a node library section. Leave it empty to use the driver default. Optional fields include `description`, `help`, `enabled` and `timeoutSeconds` (0–86400). Each driver supplies its ports and settings.

| Driver | How it runs |
| --- | --- |
| `claude` | Runs Claude Code with streaming JSON. Set `command` to `claude` or its absolute executable path. Check `/status` in the CLI. Configure permissions and session reuse in the [Inspector](../README.md#claude-code). |
| `antigravity` | Runs Google Antigravity CLI (`agy`) with streaming JSON. Sign in with `agy login` first. Use Manage nodes to set the executable on each computer. Reuse session resumes the specific conversation for this node and chat. |
| codex | Uses the executable in `command` with `codex exec` semantics. A node's explicit model overrides the JSON `model`. Write folder and sandbox settings stay under Relay's control. |
| `strata` | Selects a local model from `launchers`. Set `launcher` for the default key and `mode` to `direct` or `pi`. |
| `text-cli` | Runs `command` with `args`. Reads the prompt from stdin and returns stdout. Use `{model}` in an argument for the selected model. A Context folder sets the working directory. |
| `audio-cli` | Transcription. Supply `command` and `args` using `{audio}`, `{model}`, `{language}`, `{task}`, `{format}` and named `files`. Return the transcript on stdout. See [Whisper](whisper.json). |
| `tts-cli` | Speech. Read text from stdin, write WAV to `{output}`. Set `voices` to an ID-to-label map and `model` to one ID. With `voiceFormat: "name"`, `{model}` is the voice ID, otherwise it resolves to `<directory>/<id>.onnx`. See [Phonon](phonon.json) and [Piper](piper.json). |
| `image-cli` | Runs `command` with `args`. Write a PNG at `{output}` at the requested size. Use `{width}`, `{height}`, `{seed}`, `{model}` and `{prompt}`. When the prompt token is absent, Relay passes the prompt on stdin. |
| `moss` | Connects to the local MOSS jobs API at `url` with a `preset`. Use a foreground command such as `moss-image serve` to start it if offline. Set `command` to null for an already managed service. |

Image defaults are `width` and `height` in pixels. Choose multiples of 16 between 256 and 1536 with at most 1,048,576 total pixels. Optional `detail` is the short caption beside the dimensions.

For text, image, audio and speech CLI drivers, `files` maps placeholder names to required local files. For example, `"files": {"checkpoint": "{dir}/image.gguf"}` makes `{checkpoint}` available in `args`. Set `directory` for `{dir}` and relative file paths. Bare command names use PATH. Paths can be absolute or start with `~/`. On Windows use forward slashes in JSON and native executables. Unix-only launchers and screen sessions need their own compatible environment.

Enter one argument per array element. Relay launches executables directly and passes input as data. Treat executable definitions as trusted code. Keep credentials in each tool's own local configuration and review definitions before installing them. A new protocol beyond these drivers needs a compatible wrapper or adapter.

## Local model servers

See [strata.json](strata.json) for the two bundled profiles. Each launcher specifies a label, loopback HTTP base URL, Pi provider, model ID and foreground command with arguments. Relay checks `/health` and sends direct requests to `/v1/chat/completions`. Pi mode uses the local Pi provider settings, which should point to the same URL. Server executables are only needed when the endpoint is offline and are checked at launch. Older detached launcher definitions must be updated before use.

The optional `screen` field runs the foreground command in a private GNU Screen on Linux. Omit it for a regular child process. Do not daemonize or reuse another session inside a start command. Set `command` to null to require an external server. Pi's `piServices` and MOSS's `services` list helper names from [services](services/). They share the encoder on port 8081. Use empty arrays for installations without those dependencies. A local `<agents>/services/<name>.json` replaces the corresponding helper definition, including for bundled agents. Public helper profiles use `llama-server` on PATH. The optional legacy Strata launcher expects a server already running unless a local command is configured. Only run trusted workflows in Pi mode, as its tools can read and modify local files.

## Keeping a Strata server loaded

Set `"keepAlive": true` on a local Strata launcher to keep its server in memory between requests. Opening Relay or editing a graph does not load the model. The first request starts the server if needed. Direct and Pi share the endpoint. Set the optional agent-level `piDir` to a private Pi configuration directory and use `piServices: []` if Pi needs no helper servers. In a chat, select **Pi agent** and enable **Reuse session** to resume the same Pi session across turns.

Use **Stop local server** in the Strata Inspector between runs. Within a workflow, connect the last model result to **Logic → Stop Strata → Value**. Select the same launcher, or leave the default if the request uses the default launcher. The node passes its input through. A later request restarts the server. Sequence parallel branches before stopping a model, since a stop during an active request fails. Closing Relay releases retained servers. Relay leaves externally started servers alone.

## Timeouts

The Inspector lets you set **Execution timeout** for each agent and **Server startup timeout** for Strata and MOSS. Default follows the installed JSON. The keys are `timeoutSeconds` (600 if omitted) and `startupTimeoutSeconds` (180 if omitted, per service). Use 0 for no deadline, or 1–86400 whole seconds. A project override is stored as a decimal string in the node's config. Selecting Default removes the override on save. Changes apply to the next run. For example, to disable the default time limit for Strata on this computer, put `{"timeoutSeconds": 0}` in `<agents>/strata.json` and restart Relay.

**Stop run** cancels the current run. No timeout removes Relay's selected deadline. External tool limits and individual health and MOSS status request timeouts still apply.

## Vision inputs

Set `"vision": true` only for launchers that have an image encoder. The bundled Strata 4 profile expects a local Qwen4-35B-A3B launcher configured with a matching projector, for example [Unsloth's F16 projector](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF/tree/main) loaded with `--mmproj /path/to/mmproj-F16.gguf --no-mmproj-offload`. For Pi, the corresponding model entry in `~/.pi/agent/models.json` needs `"input": ["text", "image"]`. Model weights, launchers and personal Pi settings are external to this repository.

Connect image File nodes to Context or through text nodes to Prompt. Relay attaches up to 20 MB total of PNG, JPEG, GIF or WebP images. Pi receives each file as a separate `@path` argument. Direct mode uses inline image data. If a custom launcher lacks vision, remove the vision flag to make image requests fail clearly.

The audio-cli driver takes a local file via Audio. See whisper.json for the script and command configuration. The command receives the placeholders `{audio}`, `{model}`, `{language}`, `{task}` and `{format}` and should print only the transcript to stdout. Set `"transcribeOnly": true` for models that only support plain transcription. Paths in `files` can start with `{runtime}/` to resolve inside the agent’s runtime folder. See the project README for the offline Whisper and Cohere Nano setups.

### Google Antigravity CLI

Connect Chat Input directly to Prompt and enable Reuse session for native follow-ups. A new chat starts a separate conversation. The CLI may retain conversations even with reuse off. System instructions are sent as a prefix on every turn. Context accepts text, paths or a working folder. A connected Write folder becomes the working directory and enables writes. File and image replies must resolve inside that folder. Choose a model and reasoning effort supported by your Google account or leave both at their defaults.

The node uses per-session Google CLI permissions. It denies file writes and commands in read-only mode. Commands require write access and an explicit checkbox. URL reads, browser actions and MCP tools are separate options. Checking an option defers to the CLI policy and does not guarantee access. Browser and MCP tools may act outside the workspace. Direct URL controls are independent of search and terminal networking. Codex MCP trust does not apply. Review [Google CLI permissions](https://antigravity.google/docs/permissions/) before enabling tools.

### Codex MCP trust on this computer

Use **Manage nodes → MCP trust → Review → Trust and remember**. To undo, select **Revoke**. See [the trust guide](../README.md#remembering-mcp-trust). No source edits or restart are needed with the manager.

For manual setup, Relay reads `trustedMcpServers` only from the local Codex override in
`<agents>/codex.json`. To add a bridge, inspect its launch settings with
`codex mcp get NAME --json`, review the executable and arguments, then merge
an entry like this into your existing local file and restart Relay.

```json
{
  "trustedMcpServers": {
    "my_bridge": { "command": "/absolute/path/to/bridge", "args": ["mcp"] }
  }
}
```

All Relay Codex tasks and chats on this machine can use every tool on a listed
bridge without prompting. Review workflows before running them. Blender Python
can modify files with Blender's permissions. Only stdio bridges with matching
executable paths and arguments and no custom working directory qualify.
The only permitted environment override is XDG_RUNTIME_DIR, which must match
the optional absolute `runtimeDirectory` in the local trust entry. Changes or missing entries can block Codex startup. Remove the entry
and restart Relay to revoke the exception. Recheck software updates yourself
because matching paths do not verify executable contents.

## Pi isolation with Docker

Set `piDocker` to true in the local Strata agent and point `piDir` at a private folder containing `models.json` and `mcp.json`. Use a Pi OpenAI-compatible provider matching the launcher provider and model ID. Leave `piServices` empty for a standalone Strata endpoint. The Docker route requires the image and fails closed if it is unavailable. A workflow saved with `isolatedPi` also requires this route.

On Linux, use Docker Engine with access to the Docker socket for the user running Relay. If both Pi configuration files are in the usual location, merge these fields into the local Strata JSON, keeping the existing launchers.

```json
{
  "piDocker": true,
  "piDir": "~/.pi/agent",
  "piServices": []
}
```

This applies to every Pi launcher in the definition. Direct mode stays on the host. Docker disables shared host memory even for older workflows that selected it. Session reuse uses separate container transcripts. Restart Relay after changing the local configuration.

On Windows the runner uses Ubuntu under WSL 2 with Docker Engine and the Docker CLI installed. The Linux Pi image runs as UID 1000 with a read-only filesystem, a temporary scratch area, no host Docker socket and no network by default. Windows runs Strata and the MCP clients. Relay forwards model requests and selected inspection calls through the container's standard streams. Relay stores the Pi transcript in the workflow root under `.relay/sessions/pi-docker`. Session IDs change with the permission set. Start a new chat to discard prior conversation context after changing permissions.

Relay checks the image at startup and before isolated Pi runs. It automatically rebuilds missing, outdated or previously unlabelled images. The fingerprint covers the pinned Pi version and archive digest, `scripts/Dockerfile.pi`, `scripts/pi-bridge.mjs` and `scripts/pi-tools.mjs`. Changes to other files do not trigger a rebuild. Restart Relay after pulling updates.

Relay downloads the official Linux x64 Pi archive from GitHub when needed and verifies its SHA-256 digest. The archive is cached under `<runtimes>/relay-pi/<version>/`. The temporary Docker build context contains only the archive and three build files. Internet access may be required for the initial download or a new base image. On Windows, Ubuntu WSL must be able to access the Windows temporary directory. Use **Settings → Pi Docker → Check now** to check again or **Retry** after fixing an error. Other workflows remain available during builds. Isolated Pi waits for verification and never falls back to native Pi.

- Use a directly configured Folder node on Write folder for read/write access. The drive checkbox never removes or adds write permission. Disconnect Write folder to prevent host writes. A Context folder alone provides read access only. Without a selected folder no normal host workspace is mounted. Use dedicated local folders without linked files or junctions.
- Read all of C: adds a read-only drive mount. It starts unchecked. Only an independently writable workspace can change files. Pi translates pasted Windows paths and mirrors directories under /mnt/c. Explicit chat attachments are passed separately.
- Internet access enables Docker bridge networking, including reachable LAN services, and an HTTP fetch tool. Terminal commands are independently selectable. A read-only mount still permits disclosure of readable information. Review these settings on imported workflows.
- CADCraft and Blender checkboxes permit selected inspection calls when the respective app and MCP service are running. Arbitrary Python, CAD scripts, opening and saving through the host apps are excluded. Blender inspection defaults on.
