/* Regenerates ../../hands-data.js (the two dotted hands on the front page).
   In an empty folder outside the site: npm i three esbuild playwright @webxr-input-profiles/assets
   copy this file and render.src.js there, copy node_modules/@webxr-input-profiles/assets/dist/profiles/generic-hand/left.glb next to them,
   then: npx esbuild render.src.js --bundle --format=iife --outfile=render.js && node make.js
   The poses are the angles below (degrees of curl per joint). */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

/* both hands: turned to show a little of the palm, so every finger reads as its own curve below the index */
const FINGERS_POSE = {
  thumb: { curl: [22, 30, 30], spread: 20 },
  'index-finger': { curl: [2, 4, 4] },
  'middle-finger': { curl: [18, 34, 26] },
  'ring-finger': { curl: [36, 50, 36] },
  'pinky-finger': { curl: [56, 62, 42] },
};
const PARAMS = {
  // left side: the robot reaches in from the upper left, index finger leading
  robot: {
    kind: 'robot', model: 'left.glb', cols: 104, width: 0.5474, above: 0.215, below: 0.14,
    tilt: -13, yaw: 18, roll: -112, thick: 1.12, indexLen: 1.34, angles: FINGERS_POSE,
  },
  // right side: the human hand, rendered pointing right and mirrored on the page
  human: {
    kind: 'human', model: 'left.glb', cols: 104, width: 0.5474, above: 0.12, below: 0.25,
    tilt: 20, yaw: 18, roll: -112, indexLen: 1.14, angles: FINGERS_POSE,
  },
};

(async () => {
  const srv = http.createServer((q, s) => {
    const f = path.join(__dirname, q.url === '/' ? 'index.html' : q.url);
    if (q.url === '/') { s.setHeader('content-type', 'text/html'); return s.end('<!doctype html><script src="render.js"></script>'); }
    if (!fs.existsSync(f)) { s.statusCode = 404; return s.end(); }
    s.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : 'model/gltf-binary');
    fs.createReadStream(f).pipe(s);
  }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const pg = await b.newPage();
  pg.on('pageerror', (e) => console.error(e.message));
  await pg.goto(`http://localhost:${srv.address().port}/`);
  const out = {};
  for (const [k, p] of Object.entries(PARAMS)) out[k] = await pg.evaluate((P) => window.renderHand(P), p);
  const packed = {};
  for (const [k, h] of Object.entries(out)) {
    packed[k] = { cols: h.cols, rows: h.rows, tip: h.tip, dots: Buffer.from(h.dots.flat()).toString('base64') };
  }
  const target = process.argv[2] || path.join(__dirname, '../../hands-data.js');
  fs.writeFileSync(target, '/* Dot data for the front page hands, made by tools/hands from the MIT-licensed generic-hand model (c) 2019 Amazon. */\n'
    + 'window.PALECX_HANDS = ' + JSON.stringify(packed) + ';\n');
  for (const k in out) console.log(k, out[k].cols, 'x', out[k].rows, 'dots', out[k].dots.length, 'tip', out[k].tip);
  await b.close(); srv.close();
})();
