/* Offline renderer for the two dotted hands on the front page.
   Poses the MIT-licensed "generic-hand" model (Amazon, @webxr-input-profiles/assets), lights it, and samples the
   picture into a dot grid. Human = the skin mesh. Robot = plates and joints built on the same posed skeleton. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const chainOf = (f) => (f === 'thumb'
  ? ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip']
  : [`${f}-metacarpal`, `${f}-phalanx-proximal`, `${f}-phalanx-intermediate`, `${f}-phalanx-distal`, `${f}-tip`]);

async function loadHand(file) {
  const gltf = await new GLTFLoader().loadAsync(file);
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);
  const bones = {};
  let mesh;
  scene.traverse((o) => { if (o.isSkinnedMesh) mesh = o; else if (o.name) bones[o.name] = o; });
  return { scene, bones, mesh };
}

/* curl/spread the fingers by rotating each joint and everything after it */
function pose(hand, angles) {
  const { bones } = hand;
  const world = {}, pos = (n) => V().setFromMatrixPosition(world[n]);
  Object.entries(bones).forEach(([n, b]) => { world[n] = b.matrixWorld.clone(); });
  const wrist = pos('wrist');
  const F = pos('middle-finger-phalanx-proximal').sub(wrist).normalize();
  const N = pos('index-finger-phalanx-proximal').sub(wrist).cross(pos('pinky-finger-phalanx-proximal').sub(wrist)).normalize();
  if (pos('thumb-tip').sub(wrist).dot(N) < 0) N.negate(); // N points out of the palm
  const rotate = (chain, from, axis, deg) => {
    const p = pos(chain[from]);
    const m = new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)
      .multiply(new THREE.Matrix4().makeRotationAxis(axis, THREE.MathUtils.degToRad(deg)))
      .multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
    for (let k = from; k < chain.length; k++) world[chain[k]].premultiply(m);
  };
  ['thumb', ...FINGERS].forEach((f) => {
    const chain = chainOf(f), a = angles[f];
    if (a.spread) rotate(chain, 1, N.clone(), a.spread);
    a.curl.forEach((deg, i) => {
      const from = f === 'thumb' ? i : i + 1;
      const dir = pos(chain[from + 1]).sub(pos(chain[from])).normalize();
      const axis = dir.cross(N).normalize(); // turns the segment toward the palm
      rotate(chain, from, axis, deg);
    });
  });
  if (hand.indexLen) {
    const chain = chainOf('index-finger'), k = pos(chain[1]);
    for (let i = 2; i < chain.length; i++) {
      const d = pos(chain[i]).sub(k).multiplyScalar(hand.indexLen - 1);
      world[chain[i]].premultiply(new THREE.Matrix4().makeTranslation(d.x, d.y, d.z));
    }
  }
  Object.entries(bones).forEach(([n, b]) => {
    if (b === hand.scene || !b.parent) return;
    const local = b.parent.matrixWorld.clone().invert().multiply(world[n]);
    local.decompose(b.position, b.quaternion, b.scale);
  });
  hand.scene.updateMatrixWorld(true);
  const joint = (n) => V().setFromMatrixPosition(bones[n].matrixWorld);
  return { joint, F, N };
}

/* a tapered limb from a to b */
function limb(a, b, ra, rb, mat) {
  const g = new THREE.Group();
  const d = b.clone().sub(a), len = d.length();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(rb, ra, len, 28, 1, false), mat);
  body.position.copy(a).addScaledVector(d, 0.5);
  body.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  g.add(body);
  [[a, ra], [b, rb]].forEach(([p, r]) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat); s.position.copy(p); g.add(s); });
  return g;
}

function lengthen(joint, P) {
  return (name) => {
    const f = FINGERS.find((x) => name.startsWith(x));
    if (!f || name.endsWith('metacarpal')) return joint(name);
    const k = joint(`${f}-phalanx-proximal`);
    return joint(name).sub(k).multiplyScalar(f === 'index-finger' ? P.indexLen || 1 : 1.06).add(k);
  };
}

function robot({ joint: raw, F, N }, P) {
  const joint = lengthen(raw, P);
  const g = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 0.35, roughness: 0.34 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x4d555f, metalness: 0.55, roughness: 0.38 });
  const mid = new THREE.MeshStandardMaterial({ color: 0x9aa2ac, metalness: 0.4, roughness: 0.4 });
  const ball = (p, r, m) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m); s.position.copy(p); g.add(s); };
  const seg = (a, b, ra, rb, m, gap) => {
    const d = b.clone().sub(a).normalize();
    g.add(limb(a.clone().addScaledVector(d, gap + ra * 0.55), b.clone().addScaledVector(d, -(gap + rb * 0.55)), ra, rb, m));
  };
  const R = { index: 0.0108, middle: 0.0108, ring: 0.0102, pinky: 0.0092 };
  FINGERS.forEach((f) => {
    const [mc, pp, ip, dp, tip] = chainOf(f).map(joint);
    const r = R[f.split('-')[0]] * P.thick;
    seg(mc, pp, r * 0.8, r * 0.95, shell, 0.0035);   // palm strut
    seg(pp, ip, r, r * 0.86, shell, 0.0042);
    seg(ip, dp, r * 0.9, r * 0.78, shell, 0.004);
    g.add(limb(dp.clone().lerp(tip, 0.3), tip.clone().lerp(dp, 0.08), r * 0.82, r * 0.52, shell));
    [pp, ip, dp].forEach((p) => ball(p, r * 0.68, dark));
  });
  const [t0, t1, t2, t3] = chainOf('thumb').map(joint);
  const tr = 0.0112 * P.thick;
  seg(t0, t1, tr * 1.05, tr, shell, 0.002);
  seg(t1, t2, tr, tr * 0.82, shell, 0.004);
  g.add(limb(t2.clone().lerp(t3, 0.3), t3, tr * 0.82, tr * 0.5, shell));
  [t1, t2].forEach((p) => ball(p, tr * 0.66, dark));
  const wrist = joint('wrist');
  const inward = (p, k) => wrist.clone().lerp(p, k);
  const palm = [inward(joint('index-finger-phalanx-proximal'), 0.86), inward(joint('pinky-finger-phalanx-proximal'), 0.86),
    inward(joint('middle-finger-phalanx-proximal'), 0.88), inward(t1, 0.95), inward(t0, 1.05), inward(joint('pinky-finger-metacarpal'), 1.1), inward(joint('index-finger-metacarpal'), 0.45)];
  const hull = [];
  palm.forEach((p) => [-0.0075, 0.0075].forEach((o) => hull.push(p.clone().addScaledVector(N, o))));
  g.add(new THREE.Mesh(new ConvexGeometry(hull), new THREE.MeshStandardMaterial({ color: 0xaab1ba, metalness: 0.45, roughness: 0.4, flatShading: true })));
  g.add(limb(wrist.clone().lerp(t0, 0.7), t1.clone().lerp(t0, 0.2), 0.011, 0.014, shell));
  const knuckles = FINGERS.map((f) => joint(`${f}-phalanx-proximal`));
  // back-of-hand plates, sitting on the dorsal side
  knuckles.forEach((k) => {
    const a = wrist.clone().lerp(k, 0.38).addScaledVector(N, -0.006), b = wrist.clone().lerp(k, 0.74).addScaledVector(N, -0.006);
    g.add(limb(a, b, 0.0085, 0.0105, shell));
  });
  ball(wrist, 0.019, mid);
  // forearm: two struts and a casing, running off the edge of the picture
  const back = F.clone().negate();
  const side = F.clone().cross(N).normalize();
  const at = (d, s = 0) => wrist.clone().addScaledVector(back, d).addScaledVector(side, s);
  g.add(limb(at(0.028, 0), at(0.052, 0), 0.022, 0.024, shell));
  g.add(limb(at(0.06, 0.012), at(0.135, 0.016), 0.0115, 0.013, mid));
  g.add(limb(at(0.06, -0.012), at(0.135, -0.016), 0.0115, 0.013, mid));
  g.add(limb(at(0.142, 0), at(0.175, 0), 0.026, 0.028, shell));
  g.add(limb(at(0.214, 0), at(0.55, 0), 0.030, 0.044, shell));
  [[0.236, 0.0325], [0.33, 0.037]].forEach(([d, r]) => g.add(limb(at(d), at(d + 0.008), r, r, mid)));
  return g;
}

/* the human forearm: a smooth taper continuing the mesh */
function arm({ joint, F, N }, mat) {
  const wrist = joint('wrist');
  const back = F.clone().negate();
  const g = new THREE.Group();
  const pts = [[-0.006, 0.0232], [0.02, 0.022], [0.06, 0.0235], [0.12, 0.030], [0.2, 0.039], [0.3, 0.045], [0.55, 0.05]];
  const lathe = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([y, r]) => new THREE.Vector2(r, y)), 40), mat);
  lathe.quaternion.setFromUnitVectors(V(0, 1, 0), back);
  // wrists are wider than they are deep
  const flat = new THREE.Group();
  const side = F.clone().cross(N).normalize();
  const basis = new THREE.Matrix4().makeBasis(side, back, N.clone());
  lathe.quaternion.identity();
  flat.add(lathe);
  lathe.scale.set(1.12, 1, 0.82);
  flat.quaternion.setFromRotationMatrix(basis.determinant() < 0 ? new THREE.Matrix4().makeBasis(side.clone().negate(), back, N.clone()) : basis);
  flat.position.copy(wrist);
  g.add(flat);
  return g;
}

async function render(P) {
  const hand = await loadHand(P.model);
  if (P.kind !== 'robot') hand.indexLen = P.indexLen;
  const posed = pose(hand, P.angles);
  const { joint, F, N } = posed;
  const tipModel = (P.kind === 'robot' ? lengthen(joint, P) : joint)('index-finger-tip'); // read before the mesh is re-parented into the picture

  const skin = new THREE.MeshStandardMaterial({ color: P.skin || 0xd9a085, roughness: 0.55, metalness: 0.0 });
  const content = new THREE.Group();
  if (P.kind === 'robot') content.add(robot(posed, P));
  else {
    const tint = skin.clone(); tint.vertexColors = true;
    const tips = ['thumb-tip', ...FINGERS.map((f) => `${f}-tip`)].map(joint);
    const mids = FINGERS.map((f) => joint(`${f}-phalanx-proximal`));
    const pos = hand.mesh.geometry.attributes.position, col = [], v = V();
    for (let i = 0; i < pos.count; i++) {
      hand.mesh.getVertexPosition(i, v); v.applyMatrix4(hand.mesh.matrixWorld);
      const t = Math.max(0, 1 - Math.min(...tips.map((p) => p.distanceTo(v))) / 0.026);
      const k = Math.max(0, 1 - Math.min(...mids.map((p) => p.distanceTo(v))) / 0.022);
      col.push(1 + 0.06 * t, 1 - 0.2 * t - 0.1 * k, 1 - 0.2 * t - 0.1 * k);
    }
    hand.mesh.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    hand.mesh.material = tint; hand.mesh.frustumCulled = false; content.add(hand.scene, arm(posed, skin)); }

  // model space -> picture space: fingers to the right (+X), back of the hand to the viewer (+Z)
  const X = F.clone(), Z = N.clone().negate().addScaledVector(F, N.dot(F)).normalize(), Y = Z.clone().cross(X).normalize();
  const toView = new THREE.Matrix4().makeBasis(X, Y, Z).invert();
  const g1 = new THREE.Group(); g1.add(content); g1.quaternion.setFromRotationMatrix(toView);
  const rot = new THREE.Group(); rot.add(g1);
  const deg = THREE.MathUtils.degToRad;
  rot.rotation.set(deg(P.roll), deg(P.yaw), deg(P.tilt), 'ZYX');

  const scene = new THREE.Scene(); scene.add(rot);
  const L = P.kind === 'robot'
    ? { sky: 0x9aa4b0, ground: 0x050506, hemi: 0.55, key: [0xffffff, 2.5, [-0.4, 1, 0.7]], rim: [0xcfe0ff, 2.2, [0.6, -0.5, -0.3]], fill: [0xffffff, 0.5, [0.8, 0.2, 1]] }
    : { sky: 0x8a6a60, ground: 0x0a0504, hemi: 0.5, key: [0xffe9da, 3.1, [-0.25, 1, 0.55]], rim: [0xff9a78, 1.8, [0.5, -0.8, -0.2]], fill: [0xc9d4ff, 0.3, [1, 0.1, 0.8]] };
  scene.add(new THREE.HemisphereLight(L.sky, L.ground, L.hemi));
  [L.key, L.rim, L.fill].forEach(([c, i, p]) => { const d = new THREE.DirectionalLight(c, i); d.position.set(...p); scene.add(d); });

  scene.updateMatrixWorld(true);
  // the fingertip that "points": the right-most of index and thumb tips after posing
  const tip = content.localToWorld(tipModel.clone());

  const SS = 12, cols = P.cols, cell = P.width / cols;
  const right = tip.x + cell * 3.5, left = right - P.width;
  const top = tip.y + P.above, bottom = tip.y - P.below;
  const rows = Math.ceil((top - bottom) / cell);
  const cam = new THREE.OrthographicCamera(left, right, top, top - rows * cell, -5, 5);
  cam.position.set(0, 0, 2);
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(1);
  renderer.setSize(cols * SS, rows * SS, false);
  renderer.render(scene, cam);
  const c2 = document.createElement('canvas'); c2.width = cols * SS; c2.height = rows * SS;
  const ctx = c2.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(renderer.domElement, 0, 0);
  const px = ctx.getImageData(0, 0, c2.width, c2.height).data;
  cam.near = 1.8; cam.far = 2.2; cam.updateProjectionMatrix();
  scene.overrideMaterial = new THREE.MeshDepthMaterial();
  renderer.render(scene, cam);
  ctx.clearRect(0, 0, c2.width, c2.height);
  ctx.drawImage(renderer.domElement, 0, 0);
  const zx = ctx.getImageData(0, 0, c2.width, c2.height).data;
  const near = new Float32Array(cols * rows); // bigger = closer to the viewer, 0 = empty
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let n = 0, z = 0;
    for (let y = 0; y < SS; y++) for (let x = 0; x < SS; x++) {
      const i = ((r * SS + y) * c2.width + c * SS + x) * 4;
      if (zx[i + 3] > 250) { n++; z += zx[i]; }
    }
    if (n > SS * SS * 0.3) near[r * cols + c] = z / n;
  }
  const shade = (c, r) => {
    let step = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = c + dx, y = r + dy;
      if (x >= 0 && x < cols && y >= 0 && y < rows) step = Math.max(step, near[y * cols + x] - near[r * cols + c]);
    }
    return step > 7 ? 0.5 : step > 4 ? 0.74 : 1;
  };
  const dots = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let a = 0, R = 0, G = 0, B = 0;
      for (let y = 0; y < SS; y++) for (let x = 0; x < SS; x++) {
        const i = ((r * SS + y) * c2.width + c * SS + x) * 4, al = px[i + 3] / 255;
        a += al; R += px[i] * al; G += px[i + 1] * al; B += px[i + 2] * al;
      }
      if (a / (SS * SS) < 0.34) continue;
      const k = near[r * cols + c] ? shade(c, r) : 1;
      dots.push([c, r, Math.min(9, Math.round((a / (SS * SS)) * 9)), Math.round((R / a) * k), Math.round((G / a) * k), Math.round((B / a) * k)]);
    }
  }
  renderer.dispose();
  const tipCell = [+((tip.x - left) / cell).toFixed(1), +((top - tip.y) / cell).toFixed(1)];
  return { cols, rows, tip: tipCell, dots };
}

window.renderHand = render;
