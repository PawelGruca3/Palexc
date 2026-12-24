#!/usr/bin/env bash
# One command for the whole flow: the website, and the app that "Apply now" opens.
#   ./run-demo.sh
# Then open http://127.0.0.1:8765 . Press Ctrl+C to stop both.
set -e
cd "$(dirname "$0")"

command -v node >/dev/null || { echo "Node 22 or newer is needed: https://nodejs.org"; exit 1; }
command -v python3 >/dev/null || { echo "python3 is needed to serve the website."; exit 1; }

[ -d Palecx-App/node_modules ] || (cd Palecx-App && npm install --no-audit --no-fund)

for port in 8765 4400; do
  if lsof -iTCP:$port -sTCP:LISTEN >/dev/null 2>&1; then
    echo "Port $port is already in use, probably by an older run (that is how an old copy of the site shows up)."
    echo "Stop it first:  kill \$(lsof -tiTCP:$port -sTCP:LISTEN)"
    echo "Then run ./run-demo.sh again."
    exit 1
  fi
done

# no-store so the browser never shows a cached older copy of the site
(cd Palecx-Website && exec python3 - <<'PY' >/dev/null 2>&1
import http.server
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store"); super().end_headers()
http.server.ThreadingHTTPServer(("127.0.0.1", 8765), H).serve_forever()
PY
) &
SITE=$!
trap 'kill $SITE 2>/dev/null' EXIT INT TERM

echo
echo "Website:   http://127.0.0.1:8765"
echo "Sign-up:   http://localhost:4400/en/join/   (opened by Apply now)"
echo "Team panel: http://localhost:4400/admin/"
echo

cd Palecx-App && npm run demo
