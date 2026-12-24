# Security

Run Relay on a trusted local machine with the least privileges needed. Keep the server on loopback. Do not expose it through a network proxy or public tunnel. The local API, browser risk prompt and request headers do not authenticate users or isolate processes.

- Review imported workflows, Bash scripts and launch commands before running them. Executables may access files, the network and inherited environment variables with your permissions. Avoid running Relay from a shell containing unnecessary credentials.
- Configure agent and engine overrides under their respective local directories. Never paste secrets into a tracked definition, prompt, screenshot or example. Check exported definitions before sharing.
- Chat history and run results can persist in browser storage. Recordings, sessions and generated media may remain on disk. A CLI or provider can keep separate logs and transmit input outside your computer.
- Review MCP tools separately. They may execute code outside an agent workspace. Revoke exceptions when they are no longer needed.
- Back up important files. Run untrusted tasks only in a separately secured environment. The proposed Docker features are not active.

For a suspected vulnerability, use private vulnerability reporting on the repository's Security tab if enabled. Otherwise contact the maintainer privately through their published contact channel. Do not file a public issue containing credentials, private workflows or exploit details. If a secret is exposed, revoke or rotate it immediately.
