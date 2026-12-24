# Proposed Relay environments and setup workflows

Settings, agent discovery and the local preference are implemented. The Docker and installer features below are proposed. Relay does not execute this document or the profile example.

## Settings and first agent

Opening Relay leaves discovery idle. Choose **Settings → Discover agents**, then Codex, Claude Code, Gemini CLI or custom JSON. Search only for the selected command. Show the resolved path before registering it. Finding an executable does not prove a working login. Never sign in, install packages, trust MCPs or replace existing definitions as a side effect of discovery. Keep a user-selected setup agent ID in local settings. Provide manual configuration if no CLI exists.

## Setup workflows shipped with Relay

| Chat workflow | Questions | Proposed result |
| --- | --- | --- |
| Set up agents | What do you want to do? Which suggested agents should be installed? Which directories and package sources are acceptable? | A reviewed install plan with executable paths, source, version, download sizes when known, destination, credentials required and the exact changes to agent and engine JSON |
| Set up containers | Which agents and which tasks? Does each need file access, Git, network, GPU, session storage or MCP tools? | A Dockerfile, environment profile, mount preview and optional build and smoke test for each selection |

The chosen agent can read shipped instructions, public schemas, examples and a redacted catalog. Relay validates structured proposals and displays a diff before applying changes. A host-side installer performs approved actions. Keep package installation, image build, credentials and tool trust separate. Never execute arbitrary chat text as a setup script. Make setup idempotent and report partial changes, logs, backups and manual sign-in steps. Offer a manual path for every step. Imported graphs cannot authorize installations.

## Execution

Keep the Relay UI, orchestrator, credential handling and Docker controller on the host. A node selects **Run in container** and a named profile. A workflow carries the profile ID. Local settings determine the approved image digest, mounts, secrets and allowed network. A missing profile, unavailable daemon or unsupported permission blocks the step without falling back to host execution. A fresh container is the default. Keep session state only in explicitly selected per-agent, per-conversation storage.

| Control | Default | Other explicit choices |
| --- | --- | --- |
| Input | Copy selected files into disposable workspace | None, read-only mount, editable copy, explicit live read/write |
| Output | Stage results, validate and copy back on success | No export, dedicated writable mount |
| Git | Omit Git binary, repository metadata and credentials | Local Git, separately approved remote credentials |
| Outbound network | None | Provider-only via enforced proxy or unrestricted |
| Inbound network | No published ports | Explicit localhost service port |
| Resources | Set memory, CPU, PID, disk and time budgets | Per-profile tuning, GPU only where supported |
| Host integrations | None | Named MCP bridges after separate review |

Keep input and output paths separate. Map attached files, node paths and working directories to container paths. Reject path traversal and escaping links on both import and export. Never implicitly mount the host home, SSH agent, credential store or Docker socket. Run as a non-root user with restricted capabilities and a read-only system filesystem where feasible. Treat output files as untrusted. Omitting Git alone cannot prevent an agent from editing repository files or transferring data.

An offline local CLI can run without networking. A cloud harness needs a route to its provider. A container connecting to a host model needs a deliberately configured host endpoint. Publishing no ports does not block all outbound traffic. A provider allowlist requires actual proxy or firewall enforcement. A host MCP can act outside the container. Disallow it by default. Keep native GPU model servers as an option on systems where Docker lacks the right accelerator support.

## Example of a proposed environment profile

```json
{
  "schemaVersion": 1,
  "id": "offline-review",
  "recipe": "Dockerfile",
  "inputs": "copy",
  "outputs": "staged",
  "git": "absent",
  "network": {"outbound": "none", "publishedPorts": []},
  "resources": {"memoryMiB": 2048, "cpus": 2, "pids": 128, "timeoutSeconds": 300},
  "mcp": [],
  "persistSession": false
}
```

This example is for an offline task that fits the stated budget. Build-time downloads have separate network permissions. Resolve the profile ID against a trusted local catalog. Do not let a project pick an arbitrary Dockerfile, image, mount path or Docker flag. Keep the approved image digest and recipe hash in the local catalog. A recipe change requires a fresh review. For transfers without a registry, export the built image as a tar archive with its digest, target platform and profile ID. Save user work as explicit outputs, not changes to a running container.

## Discoverable artifacts

Store reviewed recipes under environments/<profile-id>/ with Dockerfile, profile.json, .dockerignore and README.md. Store machine-specific paths, image IDs, build logs and approvals under a local-only directory. Include a Settings view listing profiles, their files and the nodes using each one. An agent can read redacted profiles through an explicit input. No credentials in recipe files or the source ZIP. Pin base images and dependencies. Keep optional image archives outside source control. Build for the target OS and CPU architecture. Remove only Relay-owned containers after success, cancellation, timeout or failure.

## Acceptance checks

Test offline and cloud workflows separately. Verify with a dummy agent that inputs stay unchanged, forbidden paths are inaccessible, blocked requests fail, staged outputs stay within the export directory, and cancellation releases all owned containers. Repeat on Linux, Windows with Linux containers, and Apple Silicon. Test a host without Docker and a workflow with a missing profile.

## Docker references

[Bind mounts](https://docs.docker.com/engine/storage/bind-mounts/) · [Network isolation](https://docs.docker.com/engine/network/drivers/none/) · [Port publishing](https://docs.docker.com/engine/network/port-publishing/) · [Resource limits](https://docs.docker.com/engine/containers/resource_constraints/) · [Daemon security](https://docs.docker.com/engine/security/) · [Multi-platform builds](https://docs.docker.com/build/building/multi-platform/) · [Image export](https://docs.docker.com/reference/cli/docker/image/save/) · [Desktop GPU support](https://docs.docker.com/desktop/features/gpu/)
