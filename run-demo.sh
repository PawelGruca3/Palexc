#!/usr/bin/env bash
# One command for the whole flow: the website, and the app that "Apply now" opens.
#   ./run-demo.sh
# Then open http://127.0.0.1:8765 . Press Ctrl+C to stop both.
set -e
cd "$(dirname "$0")"

command -v node >/dev/null || { echo "Node 22 or newer is needed: https://nodejs.org"; exit 1; }
command -v python3 >/dev/null || { echo "python3 is needed to serve the website."; exit 1; }

[ -d Palecx-App/node_modules ] || (cd Palecx-App && npm install --no-audit --no-fund)

(cd Palecx-Website && exec python3 -m http.server 8765 --bind 127.0.0.1 >/dev/null 2>&1) &
SITE=$!
trap 'kill $SITE 2>/dev/null' EXIT INT TERM

echo
echo "Website:   http://127.0.0.1:8765"
echo "Sign-up:   http://localhost:4400/en/join/   (opened by Apply now)"
echo "Team panel: http://localhost:4400/admin/"
echo

cd Palecx-App && npm run demo
