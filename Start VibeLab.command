#!/bin/zsh
cd -- "$(dirname -- "$0")"
if [[ -x .tools/node-v24.11.0-darwin-arm64/bin/node ]]; then
  .tools/node-v24.11.0-darwin-arm64/bin/node serve.cjs --open
elif command -v node >/dev/null 2>&1; then
  node serve.cjs --open
else
  print 'Install Node.js from https://nodejs.org, then double-click this file again.'
  read 'reply?Press Return to close.'
fi
