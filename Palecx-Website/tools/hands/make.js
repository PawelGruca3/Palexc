/* Draws the two dotted hands on the front page and writes ../../hands-data.js.   Run: node make.js
   No packages needed. Each hand is modelled as rounded, tapered limbs (x right, y down, z towards the viewer),
   lit with shadows and ambient occlusion by ray marching, then sampled into a dot grid.
   To change a pose, move the points below: [x, y, z, radius]. */
const fs = require('fs'), path = require('path');

const CELL = 14.6; // size of one dot in model units
const SS = 5;      // rays per dot and axis

/* ---------- shapes ---------- */
// distance to a limb that tapers from radius r1 at a to r2 at b
function cone(p, a, b) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
  const l2 = bx * bx + by * by + bz * bz, rr = a[3] - b[3], a2 = l2 - rr * rr, il2 = 1 / l2;
  const y = px * bx + py * by + pz * bz, z = y - l2;
  const qx = px * l2 - bx * y, qy = py * l2 - by * y, qz = pz * l2 - bz * y;
  const x2 = qx * qx + qy * qy + qz * qz, y2 = y * y * l2, z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - b[3];
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - a[3];
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - a[3];
}
const chain = (...pts) => pts.slice(1).map((p, i) => [pts[i], p]);
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const limbs = (p, list, k) => list.reduce((d, [a, b]) => smin(d, cone(p, a, b), k), 1e9);

/* ---------- the human hand: index pointing, the others curled under, thumb along the bottom ---------- */
const HUMAN = {
  palm: chain([500, 352, 0, 104], [640, 432, 0, 138], [760, 505, 0, 138], [1100, 705, -10, 168], [1750, 1070, -20, 200]),
  fingers: [
    chain([62, 120, 10, 17], [170, 150, 10, 27], [250, 163, 12, 34], [335, 188, 14, 44], [430, 250, 10, 50], [545, 335, 0, 70]), // index
    chain([520, 350, 45, 58], [345, 292, 75, 49], [255, 312, 85, 45], [165, 385, 85, 40], [100, 452, 80, 32], [88, 478, 78, 25]), // middle
    chain([530, 395, -10, 52], [385, 362, 30, 40], [285, 395, 45, 33], [190, 455, 45, 25]), // ring
    chain([540, 420, -75, 46], [420, 395, -75, 36], [330, 425, -70, 26]), // little
    chain([700, 530, 50, 100], [545, 515, 110, 68], [425, 505, 135, 49], [355, 485, 140, 42], [292, 482, 140, 30]), // thumb
  ],
  tips: [[62, 120], [95, 470], [190, 455], [292, 482]],
  nails: [[92, 106, 26], [320, 450, 24]],
  blend: [44, 26, 22, 20, 34],
};

/* ---------- the robot hand: separate plates with dark joints between them ---------- */
const R = (pts, k = 6) => ({ parts: chain(...pts), k });
const ROBOT = {
  shells: [
    R([[-640, -330, 0, 78], [-160, -85, 0, 66]]),                       // upper arm, runs off the screen
    R([[-110, -50, -10, 62], [95, 78, -10, 56]]),                       // collar before the forearm
    R([[228, 212, 0, 86], [372, 213, 5, 93], [520, 285, 10, 66], [600, 322, 8, 40]], 26), // forearm and back of hand
    R([[420, 345, -25, 62], [575, 385, -20, 42]]),                      // under the knuckles
    R([[655, 341, 20, 41], [780, 343, 25, 37]]),                        // index
    R([[862, 350, 25, 33], [922, 382, 25, 29]]),
    R([[972, 408, 25, 30], [1046, 438, 25, 26]]),
    R([[665, 425, -20, 35], [778, 456, -10, 46]]),                      // middle
    R([[818, 525, -5, 40], [820, 598, -5, 40]]),
    R([[812, 668, -5, 37], [800, 738, -5, 29]]),
    R([[625, 440, -70, 28], [716, 520, -60, 34]]),                      // ring
    R([[738, 552, -55, 35], [728, 604, -55, 33]]),
    R([[692, 648, -45, 31], [638, 690, -40, 25]]),
    R([[232, 370, 45, 66], [266, 425, 55, 72], [300, 458, 55, 54]], 30), // ball of the thumb
    R([[364, 515, 60, 51], [424, 595, 65, 46]]),                        // thumb
    R([[478, 645, 65, 41], [530, 702, 65, 33]]),
  ],
  joints: [
    ...chain([-160, -85, 0, 30], [-110, -50, -10, 30]), ...chain([95, 78, -10, 30], [228, 212, 0, 32]),
    ...chain([600, 322, 0, 18], [655, 341, 20, 18]), ...chain([780, 343, 25, 18], [862, 350, 25, 16]),
    ...chain([922, 382, 25, 16], [972, 408, 25, 15]), ...chain([560, 372, -20, 18], [665, 425, -20, 18]),
    ...chain([778, 456, -10, 20], [818, 525, -5, 20]), ...chain([820, 598, -5, 18], [812, 668, -5, 18]),
    ...chain([520, 340, -50, 18], [625, 440, -70, 18]), ...chain([716, 520, -60, 16], [738, 552, -55, 16]),
    ...chain([728, 604, -55, 15], [692, 648, -45, 15]), ...chain([230, 270, 20, 22], [232, 370, 45, 24]),
    ...chain([300, 458, 55, 26], [364, 515, 60, 24]), ...chain([424, 595, 65, 20], [478, 645, 65, 20]),
  ],
  grooves: [[[190, 296], [420, 318]], [[588, 300], [622, 372]]], // panel lines on the plates
};

function humanSdf(p) {
  const palm = limbs(p, HUMAN.palm, 70);
  let d = palm;
  HUMAN.fingers.forEach((f, i) => { d = Math.min(d, smin(palm, limbs(p, f, 14), HUMAN.blend[i])); });
  return d;
}
function robotSdf(p, out) {
  let d = 1e9, joint = false;
  for (const s of ROBOT.shells) d = Math.min(d, limbs(p, s.parts, s.k));
  for (const [a, b] of ROBOT.joints) { const j = cone(p, a, b); if (j < d) { d = j; joint = true; } }
  if (out) out.joint = joint;
  return d;
}

/* ---------- light ---------- */
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const L = norm([-0.3, -0.78, 0.55]);
const H = norm([L[0], L[1], L[2] + 1]);
const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => {
  const xi = Math.floor(x), yi = Math.floor(y), u = smooth(0, 1, x - xi), v = smooth(0, 1, y - yi);
  return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v;
};
const ramp = (stops, t) => {
  let i = 1; while (i < stops.length - 1 && t > stops[i][0]) i++;
  const [a, ca] = stops[i - 1], [b, cb] = stops[i];
  return mix(ca, cb, clamp((t - a) / (b - a)));
};
const SKIN = [[0, [26, 8, 7]], [0.22, [86, 40, 34]], [0.45, [158, 92, 76]], [0.68, [206, 150, 128]], [0.86, [234, 196, 176]], [1, [255, 238, 228]]];
const METAL = [[0, [8, 9, 11]], [0.25, [52, 55, 60]], [0.55, [120, 124, 130]], [0.8, [184, 188, 194]], [1, [252, 253, 255]]];

function shade(sdf, p, robot, info) {
  const e = 1.5;
  const n = norm([0, 1, 2].map((i) => { const a = p.slice(), b = p.slice(); a[i] += e; b[i] -= e; return sdf(a) - sdf(b); }));
  let ao = 0, w = 1;
  for (const h of [8, 20, 38, 62]) { ao += w * Math.max(0, h - sdf(p.map((x, i) => x + n[i] * h))) / h; w *= 0.65; }
  ao = clamp(1 - ao * 0.55);
  let sh = 1, t = 6;
  while (t < 320 && sh > 0.02) { const d = sdf(p.map((x, i) => x + (n[i] * 2 + L[i] * t))); sh = Math.min(sh, (9 * d) / t); t += clamp(d, 6, 40); }
  sh = clamp(sh);
  const diff = clamp(n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
  const front = clamp(n[2]);
  if (robot) {
    const spec = Math.pow(clamp(n[0] * H[0] + n[1] * H[1] + n[2] * H[2]), 26);
    let I = (0.1 + 0.5 * diff * (0.35 + 0.65 * sh) + 0.22 * front) * (0.45 + 0.55 * ao) + 0.45 * spec * sh;
    if (info.joint) I *= 0.28;
    for (const [[ax, ay], [bx, by]] of ROBOT.grooves) {
      const dx = bx - ax, dy = by - ay, u = clamp(((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy));
      if (Math.hypot(p[0] - ax - dx * u, p[1] - ay - dy * u) < 9) I *= 0.3;
    }
    I *= 0.36 + 0.64 * smooth(20, 540, p[0]);       // the arm falls into the dark
    I *= 1 + 0.6 * Math.exp(-((p[0] - 540) ** 2 + (p[1] - 290) ** 2 * 2) / 30000);
    return ramp(METAL, clamp(I * 1.08));
  }
  let I = (0.09 + 0.62 * diff * (0.3 + 0.7 * sh) + 0.27 * front) * (0.35 + 0.65 * ao);
  I += (noise(p[0] / 26, p[1] / 26) - 0.5) * 0.2 + (noise(p[0] / 80, p[1] / 80) - 0.5) * 0.14;
  for (const [x, y, r] of HUMAN.nails) I += 0.3 * clamp(1 - Math.hypot((p[0] - x) / 2.2, p[1] - y) / r);
  let col = ramp(SKIN, clamp(I * 1.12));
  const tip = Math.max(...HUMAN.tips.map(([x, y]) => 1 - clamp(Math.hypot(p[0] - x, p[1] - y) / 120)));
  col = mix(col, [col[0] * 1.02, col[1] * 0.68, col[2] * 0.68], tip);
  const grey = col[0] * 0.3 + col[1] * 0.55 + col[2] * 0.15;
  const fade = 1 - 0.8 * smooth(590, 1120, p[0] + (p[1] - 450) * 0.35); // the arm falls into the dark
  return mix(col, [grey, grey, grey], 0.12).map((c) => c * fade);
}

/* ---------- sample into dots ---------- */
function render(sdf, robot, box, tip) {
  const cols = Math.ceil((box[2] - box[0]) / CELL), rows = Math.ceil((box[3] - box[1]) / CELL);
  const dots = [], info = {};
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const cx = box[0] + (c + 0.5) * CELL, cy = box[1] + (r + 0.5) * CELL;
    if (sdf([cx, cy, 0]) > 420) continue;
    let hit = 0; const sum = [0, 0, 0];
    for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) {
      const p = [box[0] + (c + (i + 0.5) / SS) * CELL, box[1] + (r + (j + 0.5) / SS) * CELL, 320];
      let found = false;
      for (let s = 0; s < 90 && p[2] > -320; s++) {
        const d = sdf(p, info);
        if (d < 0.8) { found = true; break; }
        p[2] -= d;
      }
      if (!found) continue;
      hit++;
      if ((i + j) % 2 === 0) { const col = shade(sdf, p, robot, info); col.forEach((v, k) => { sum[k] += v; }); sum.n = (sum.n || 0) + 1; }
    }
    const cover = hit / (SS * SS);
    if (cover < 0.3 || !sum.n) continue;
    const rgb = sum.map((v) => Math.round(clamp(v / sum.n, 0, 255)));
    if (Math.max(...rgb) < 14) continue;
    dots.push([c, r, Math.min(9, Math.round(cover * 9)), ...rgb]);
  }
  return { cols, rows, tip: [+((tip[0] - box[0]) / CELL).toFixed(1), +((tip[1] - box[1]) / CELL).toFixed(1)], unit: CELL, dots };
}

const hands = {
  robot: render(robotSdf, true, [-560, -370, 1090, 790], [1072, 445]),
  human: render(humanSdf, false, [32, 84, 1700, 1140], [46, 120]),
};
if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(hands));
const packed = {};
for (const [k, h] of Object.entries(hands)) {
  packed[k] = { ...h, dots: Buffer.from(h.dots.flat()).toString('base64') };
  console.log(k, h.cols, 'x', h.rows, 'dots', h.dots.length, 'tip', h.tip);
}
fs.writeFileSync(path.join(__dirname, '../../hands-data.js'),
  '/* Dot data for the two hands on the front page, made by tools/hands/make.js. */\nwindow.PALECX_HANDS = ' + JSON.stringify(packed) + ';\n');
