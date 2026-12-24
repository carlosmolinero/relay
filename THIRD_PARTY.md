# Third-party software

Relay's own code is licensed under GNU AGPL version 3 only. Third-party components retain their own copyright and license terms. Keep the [complete bundled notices](src/chat-licenses.txt) when distributing the browser build.

| Browser component | Version | License and source |
| --- | --- | --- |
| markdown-it | 14.3.0 | [MIT](https://github.com/markdown-it/markdown-it/tree/14.3.0) |
| KaTeX | 0.16.47 | [MIT](https://github.com/KaTeX/KaTeX/tree/v0.16.47) |
| highlight.js | 11.11.1 | [BSD-3-Clause](https://github.com/highlightjs/highlight.js/tree/11.11.1) |

The notices also cover entities, linkify-it, mdurl, punycode.js and uc.micro included via markdown-it. The runtime uses browser MathML. No separate font download is required.

## Rebuilding the browser bundle

The checked-in bundle is generated from [the entry module](scripts/chat-entry.js). In a clean checkout, install the pinned build inputs and run the bundler. These commands require network access to the npm registry.

```sh
npm install --no-save --package-lock=false --ignore-scripts markdown-it@14.3.0 katex@0.16.47 highlight.js@11.11.1 esbuild@0.27.7
npx --no-install esbuild scripts/chat-entry.js --bundle --minify --format=esm --outfile=src/chat-vendor.js
npm test
```

External model weights, engines, CLI agents, MCP servers, speech packages, Python runtimes and third-party applications are not included. Install and license them separately. A configuration example does not grant rights to the referenced software or models.
