/* One command, one address: the website AND the waitlist app (Palecx-App).
   Run it with ./run-demo.sh, then open http://localhost:8765

   - Website files are served from Palecx-Website.
   - Everything else (the join pages, /api, /admin, ...) goes to the app, which runs in demo mode on an
     inner port. Demo mode = fake email, fake ID check and an in-memory database; everything is lost on stop.
   - Nothing here is for production. There, the app is deployed (Cloudflare) and serves the site's links itself. */
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.join(here, 'Palecx-Website');
const APPDIR = path.join(here, 'Palecx-App');
const PORT = Number(process.env.PORT) || 8765;
const APP_PORT = Number(process.env.APP_PORT) || 4400;
const ORIGIN = `http://localhost:${PORT}`;

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8',
};

const busy = (port) => new Promise((resolve) => {
  const s = net.connect(port, '127.0.0.1');
  s.on('connect', () => { s.destroy(); resolve(true); });
  s.on('error', () => resolve(false));
});
for (const port of [PORT, APP_PORT]) {
  if (await busy(port)) {
    console.error(`\nPort ${port} is already in use, probably by an older run (that is how an old copy of the site shows up).`);
    console.error(`Stop it first:  kill $(lsof -tiTCP:${port} -sTCP:LISTEN)\nThen run ./run-demo.sh again.\n`);
    process.exit(1);
  }
}

/* the app, in demo mode, on the inner port */
const astro = path.join(APPDIR, 'node_modules', 'astro', 'bin', 'astro.mjs');
if (!fs.existsSync(astro)) { console.error('The app is not installed. Run ./run-demo.sh (it installs it).'); process.exit(1); }
const child = spawn(process.execPath, [astro, 'dev', '--port', String(APP_PORT), '--ignore-lock'], {
  cwd: APPDIR,
  stdio: ['ignore', 'ignore', 'inherit'],
  env: {
    ...process.env,
    MOCK_EXTERNAL: '1', DEMO: '1',
    PUBLIC_SITE_URL: ORIGIN, PUBLIC_WEBSITE_URL: ORIGIN,
    PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
    SESSION_SECRET: 'mock-only', AGENT_SECRET: 'mock-only',
    ADMIN_EMAILS: 'boss@palecx.example,second@palecx.example',
    SUPABASE_URL: '', DIDIT_API_KEY: '',
  },
});
const stop = () => { try { child.kill('SIGTERM'); } catch {} process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop); process.on('exit', () => { try { child.kill('SIGTERM'); } catch {} });
child.on('exit', (code) => { if (code) console.error(`\nThe app stopped (code ${code}).`); process.exit(code || 0); });

/* a file of the website, or null */
function siteFile(url) {
  let p;
  try { p = decodeURIComponent(url.split('?')[0].split('#')[0]); } catch { return null; }
  if (p.endsWith('/')) p += 'index.html';
  const f = path.normalize(path.join(SITE, p));
  if (!f.startsWith(SITE + path.sep)) return null;
  try { return fs.statSync(f).isFile() ? f : null; } catch { return null; }
}

const server = http.createServer((req, res) => {
  const f = siteFile(req.url);
  if (f && (req.method === 'GET' || req.method === 'HEAD')) {
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(f).pipe(res);
  }
  /* not a website file: it belongs to the app. The Host header stays as the visitor sent it, so the app's own checks match. */
  const up = http.request({ host: '127.0.0.1', port: APP_PORT, path: req.url, method: req.method, headers: req.headers }, (r) => {
    res.writeHead(r.statusCode, r.headers);
    r.pipe(res);
  });
  up.on('error', () => { res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('The app is still starting. Reload in a few seconds.'); });
  req.pipe(up);
});
/* the app's dev server keeps a websocket open; pass it through */
server.on('upgrade', (req, socket, head) => {
  const up = net.connect(APP_PORT, '127.0.0.1', () => {
    up.write(`${req.method} ${req.url} HTTP/1.1\r\n${Object.entries(req.headers).map(([k, v]) => `${k}: ${v}`).join('\r\n')}\r\n\r\n`);
    if (head.length) up.write(head);
    socket.pipe(up).pipe(socket);
  });
  up.on('error', () => socket.destroy());
  socket.on('error', () => up.destroy());
});
server.listen(PORT, '127.0.0.1');

/* say so once the app answers */
for (let i = 0; i < 120; i++) {
  await new Promise((r) => setTimeout(r, 500));
  if (await busy(APP_PORT)) break;
}
console.log(`
  PALECX is running.

  Website      ${ORIGIN}
  Join (Apply now opens this)   ${ORIGIN}/en/join/
  Team panel (demo, no login)   ${ORIGIN}/admin/

  Demo mode: email, ID check and database are fake and reset when you stop.
  Press Ctrl+C to stop.
`);
