#!/usr/bin/env bash
# One command for the whole thing: the website and the waitlist app.
#   ./run-demo.sh        then open http://localhost:8765
set -e
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Node 22 or newer is needed: https://nodejs.org"; exit 1; }
[ -d Palecx-App/node_modules ] || (cd Palecx-App && npm install --no-audit --no-fund)
exec node run-demo.mjs
