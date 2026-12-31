# Relay configuration standard

Run `node paths.mjs` from the Relay checkout under the account that starts Relay. It prints the effective paths without reading secrets. Use those paths for manual setup, installers and agent-assisted setup. Manage Nodes and Settings use them automatically.

## Default directories

| System | Configuration root | Runtime root (`<runtimes>`) |
| --- | --- | --- |
| Linux | `~/.config/relay` | `~/.local/share/relay/agents` |
| Windows | `%APPDATA%\Relay` | `%LOCALAPPDATA%\Relay\agents` |
| macOS | `~/Library/Application Support/Relay` | `~/Library/Application Support/Relay/Data/agents` |

Linux respects absolute `XDG_CONFIG_HOME` and `XDG_DATA_HOME`. On Windows, settings may roam with the user profile. Review executable paths and MCP trust on each computer. The runtime stays local.

| Location | Contents |
| --- | --- |
| `<agents>` | Configuration root plus `agents/`. One JSON file per agent, including custom nodes and overrides |
| `<agents>/services/` | Helper definitions such as `encoder.json` and `embedder.json` |
| `<agents>/settings/setup.json` | Preferred setup agent |
| `<engines>` | Configuration root plus `engines/`. One JSON file per engine |
| `<runtimes>/<id>/` | Relay-managed dependencies, virtual environments and agent-specific assets |

For a separate installation, set `RELAY_LOCAL_AGENTS_DIR`, `RELAY_LOCAL_ENGINES_DIR` and/or `RELAY_RUNTIME_DIR` to absolute directories before starting Relay. Each replaces the corresponding directory printed by `node paths.mjs`. Otherwise checkouts using this standard share changes, including disabled nodes and MCP permissions. Only run trusted checkouts.

## Add or change an agent

Keep portable defaults in the repository's `agents/` and `engines/`. Store machine-specific changes outside Git. For example, on Windows create `%APPDATA%\Relay\agents\codex.json` with the actual executable path on that computer.

```json
{
  "command": "C:/Tools/Codex/codex.exe"
}
```

On Linux the equivalent file is `~/.config/relay/agents/codex.json`. On macOS use `~/Library/Application Support/Relay/agents/codex.json`. Merge changes into any existing file to preserve other fields. Use Manage Nodes to change MCP trust. Keep credentials in the provider's own credential store.

Matching IDs override top-level keys. Arrays and nested objects replace entire values. New IDs need a complete definition. See the [agent reference](agents/README.md) and [engine examples](README.md#where-json-belongs). Use absolute paths for external programs and weights. They can stay in their existing locations.

## Python agents

**All text-to-speech (TTS) and speech-to-text (STT) downloads are optional.** You can use Relay and text chat without any speech models. Install only the models your workflows use. Voice input and spoken replies work independently.

In a CLI agent definition, `"command": "{python}"` selects the interpreter inside `<runtimes>/<id>/`. Use `"directory": "{runtime}"` when relative assets live there, as with Piper. Bundled adapter scripts such as whisper.py stay in Git. For a virtual environment named after the node ID, the interpreter is `Scripts/python.exe` on Windows and `bin/python` on macOS and Linux.

For example, create the Piper environment in Windows PowerShell from the checkout.

```powershell
$paths = node paths.mjs | ConvertFrom-Json
$runtime = Join-Path $paths.runtimes 'piper'
py -3.12 -m venv $runtime
$python = Join-Path $runtime 'Scripts/python.exe'
& $python -m pip install piper-tts==1.9.2
& $python -m piper.download_voices --data-dir $runtime es_ES-davefx-medium
```

See the [README](README.md) for Linux setup commands. Platform support depends on each tool and its dependencies. Linux launchers using GNU Screen or Flatpak need platform-specific replacements elsewhere.

## Upgrade from checkout-local settings

1. Stop Relay and run `node paths.mjs` in the new checkout. Back up any existing settings.
2. Copy the contents of the old `agents/local/` and `engines/local/` into the printed agent and engine directories, including services and settings. Merge conflicts manually. Relay no longer scans those old directories by default. Review relative paths and trust entries before running.
3. Skip this step if you use no speech models. For each speech model you use, rerun its installer from the new checkout. Use `npm run setup:phonon` for US and UK English and `npm run setup:piper` for Spanish. See the [README](README.md) for prerequisites. Recreate any manually installed Python environments under `<runtimes>/phonon`, `<runtimes>/piper` and `<runtimes>/whisper`. Virtual environments can embed absolute paths. Restore Phonon's `hf/` cache and Piper's voice files beside their environment directories' `bin/` or `Scripts/` folders. Whisper uses the user's Hugging Face cache.
4. Run `npm run agents`, restart Relay and reload the browser. Test each installed model before removing old files. Projects, recordings, images and chat sessions remain separate from these settings.

## Codex browser automation

Use **Manage Nodes → MCP trust** to review and trust a local browser MCP that you have installed. Relay recognizes trusted servers named `playwright`, `chrome-devtools`, `puppeteer` or `browser`, optionally ending in `-mcp`. For another name, add the field `"browserMcpServer": "your-server-name"` to the existing local Codex JSON. Restart Relay after manual edits.

In **Codex → Inspector → Permissions**, Browser automation controls all the listed bridges together. Off disables them for the run. On uses the existing local trust checks and allows their tools without further prompts. A browser may have access to signed-in accounts. Prefer a separate browser profile. A workflow cannot install or trust a server. Other servers and browser plugins are outside this switch. No browser server is required for Live web search.

## Spanish and other non-ASCII text on Windows

Relay uses UTF-8 for subprocess input and output. The bundled Python audio nodes start with `["-I", "-X", "utf8", ...]`. If you copied an older `args` list into a local override, put `"-X", "utf8"` after `"-I"` and before the script or `"-m"`. Keep the remaining arguments unchanged. Restart Relay and try a fresh recording. Previous transcripts containing replacement characters cannot be repaired by changing the encoding.
