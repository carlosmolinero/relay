# Contributions and releases

Use Node.js 22 or later and run `npm test`. Discuss substantial changes before submitting a patch. Only contribute work you have permission to share under AGPL-3.0-only. Preserve third-party notices and document new dependencies. This project does not request a copyright assignment.

## Before publishing

1. Follow the [configuration standard](CONFIGURATION.md) for all agent and engine settings, runtimes and installation workflows. Keep project state in `.relay/`. Edit local copies of example projects. Review the repository's allowlist in `.gitignore` when adding new source files. Never force-add a private directory.
2. Run `git status --short`, `git diff --cached --stat`, `git diff --cached --check` and review the actual staged changes with `git diff --cached`. Check tracked files and prior commits for credentials, personal paths and private data. Ignore rules cannot protect files already tracked.
3. Check your Git author name and email before committing. Use a GitHub-provided private email address if appropriate. Enable GitHub secret scanning, push protection and private vulnerability reporting where available.
4. Push only the reviewed branch. Never upload the working directory or the hidden Git database as a folder. To create a clean source release after committing, use `git archive --format=zip --output=Relay-source.zip HEAD`. Inspect the archive and test it in a clean directory.
5. Keep the license, risk notice and third-party notices with the source. When distributing builds, provide the corresponding source under the terms of the license. If operating a modified network version, ensure its users can obtain that exact source as required by section 13.
