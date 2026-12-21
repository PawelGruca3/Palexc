import * as THREE from 'three';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import fontData from './title-font.js';

const canvas = document.getElementById('title3d');
const hero = document.getElementById('top');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const fail = (err) => { console.warn('3D title unavailable', err); dispatchEvent(new Event('palecx:title-failed')); };
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (err) { fail(err); throw err; }
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
try { scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; } catch (err) { console.warn('environment map skipped', err); }

const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
camera.position.set(0, 0, 12);

const key = new THREE.DirectionalLight(0xffffff, 1.4);
key.position.set(3, 4, 7);
scene.add(key);
const fill = new THREE.PointLight(0xdfe7f0, 18, 30, 2);
fill.position.set(0, 0, 5);
scene.add(fill);

// Satin silver: a neutral grey metal with a soft sheen. The sides (extrusion and bevel) are lit from the front and above
// so they read as mid-grey metal, not a dark slab; the face keeps a gentle gradient.
const mat = new THREE.MeshPhysicalMaterial({
  color: 0xb0b4ba, metalness: 0.9, roughness: 0.46, clearcoat: 0.2, clearcoatRoughness: 0.5,
});
scene.environmentIntensity = 0.32;
key.color.set(0xffffff);
key.intensity = 0.62;
key.position.set(-3, 4, 8);
fill.color.set(0xffffff);
fill.intensity = 0;
const rim = new THREE.DirectionalLight(0xffffff, 0.4);
rim.position.set(5, -2, 4);
scene.add(rim);

// Shading that rolls smoothly: the front and back faces stay perfectly flat, while the rounded edge and the walls
// share smooth normals (vertices welded, normals averaged), so light moves across them as one continuous gradient.
function smoothLetter(src) {
  // A glyph can come as several shapes, each with its own caps group and walls group: gather them all.
  const part = (mi) => {
    const chunks = src.groups.filter((g) => g.materialIndex === mi)
      .map((g) => src.attributes.position.array.slice(g.start * 3, (g.start + g.count) * 3));
    const arr = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
    let o = 0; chunks.forEach((c) => { arr.set(c, o); o += c.length; });
    const p = new THREE.BufferGeometry();
    p.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return p;
  };
  const caps = part(0); caps.computeVertexNormals();                          // flat per triangle
  const sides = mergeVertices(part(1), 1e-4); sides.computeVertexNormals();   // smooth
  const out = mergeGeometries([caps, sides.toNonIndexed()]);
  src.dispose();
  return out;
}

// Build the title letter by letter so each one can turn toward the cursor on its own pivot.
// In this font the middle bar of the E is a separate floating shape, which leaves a seam where it meets the stem.
// Join it to the stem so the E is one clean outline with a single continuous surface.
(() => {
  const g = fontData.glyphs.E, bar = 'm 649 414 l 649 286 l 249 286 l 249 414 l 649 414 ';
  if (!g || !g.o.startsWith(bar) || !g.o.includes(' l 198 573 l 198 178 ')) return;
  g.o = g.o.slice(bar.length).replace(' l 198 573 l 198 178 ', ' l 198 573 l 198 414 l 649 414 l 649 286 l 198 286 l 198 178 ');
})();
const font = new Font(fontData);
const TEXT = 'PALECX', SIZE = 1, DEPTH = 0.16;
const inner = new THREE.Group();
const group = new THREE.Group();
group.add(inner);
scene.add(group);
const pivots = [];
let cursor = 0;
for (let i = 0; i < TEXT.length; i++) {
  const ch = TEXT[i];
  const geo = smoothLetter(new TextGeometry(ch, {
    font, size: SIZE, depth: DEPTH, curveSegments: 28,
    bevelEnabled: true, bevelThickness: 0.055, bevelSize: 0.04, bevelSegments: 10,
  }));
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const cx = (bb.min.x + bb.max.x) / 2;
  geo.translate(-cx, 0, -DEPTH / 2);
  const pivot = new THREE.Group();
  pivot.add(new THREE.Mesh(geo, mat));
  pivot.position.x = cursor + cx;
  inner.add(pivot);
  const adv = fontData.glyphs[ch].ha / fontData.resolution * SIZE;
  const next = TEXT[i + 1];
  const kern = next ? (fontData.kern[ch + next] || 0) / fontData.resolution * SIZE : 0;
  cursor += adv + kern + 0.035;
  pivots.push({ pivot, baseY: 0, rx: 0, ry: 0 });
}
const box = new THREE.Box3().setFromObject(inner);
const centre = box.getCenter(new THREE.Vector3());
const worldSize = box.getSize(new THREE.Vector3());
inner.position.set(-centre.x, -centre.y, 0);

// Fit to the head page: title spans the width and sits in the upper half, behind the figure.
const TITLE_Y = 0.09;   // title centre sits this fraction of the page height above the middle
let fitScale = 1, fitX = 0, fitY = 0, visW = 1, visH = 1;
function resize() {
  const w = hero.clientWidth, h = hero.clientHeight;
  // Supersample: always render at least 2x (capped by pixel count) so the letter edges stay crisp even on 1x screens.
  let pr = Math.min(Math.max(devicePixelRatio || 1, 2), 3);
  while (pr > 1 && w * h * pr * pr > 9e6) pr -= 0.25;
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  visH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
  visW = visH * camera.aspect;
  fitScale = (visW * (camera.aspect > 1 ? 0.8 : 0.94)) / worldSize.x;
  fitX = 0;                                  // centred
  fitY = visH * (camera.aspect > 1 ? TITLE_Y : 0.2);
  group.scale.setScalar(fitScale);
  group.position.set(fitX, fitY, 0);
  render();
}
new ResizeObserver(resize).observe(hero);

// Pointer: every letter looks toward the cursor.
const pointer = { x: 0.15, y: 0.05, tx: 0.15, ty: 0.05, active: false };
addEventListener('pointermove', (e) => {
  const r = hero.getBoundingClientRect();
  pointer.tx = THREE.MathUtils.clamp((e.clientX - r.left) / r.width * 2 - 1, -1.2, 1.2);
  pointer.ty = THREE.MathUtils.clamp(-((e.clientY - r.top) / r.height * 2 - 1), -1.2, 1.2);
  pointer.active = true;
}, { passive: true });

const tmp = new THREE.Vector3();
const ease = (t) => 1 - Math.pow(1 - t, 4);
const t0 = performance.now();
let visible = true;
new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) loop(); }).observe(hero);

function render() {
  const t = (performance.now() - t0) / 1000;
  const idle = reduce ? 0 : 1;
  pointer.x += (pointer.tx - pointer.x) * 0.08;
  pointer.y += (pointer.ty - pointer.y) * 0.08;
  const px = pointer.x + (pointer.active ? 0 : Math.sin(t * 0.5) * 0.25 * idle);
  const py = pointer.y + (pointer.active ? 0 : Math.cos(t * 0.4) * 0.12 * idle);
  const targetX = px * visW * 0.5, targetY = py * visH * 0.5 + 0; // cursor in world units on the z=0 plane
  pivots.forEach((p, i) => {
    p.pivot.getWorldPosition(tmp);
    const dx = targetX - tmp.x, dy = targetY - (tmp.y);
    // Each letter turns by its own amount: the farther it is from the cursor, the more it turns toward it.
    // A letter right under the cursor stays square; letters far away lean in (soft limit, about 2 degrees).
    const yaw = Math.tanh(dx / (visW * 0.2)) * 0.035;
    const pitch = -Math.tanh(dy / (visH * 0.35)) * 0.017;
    const k = 0.07 - i * 0.004;
    p.ry += (yaw - p.ry) * k;
    p.rx += (pitch - p.rx) * k;
    p.pivot.rotation.set(p.rx, p.ry, 0);
    const intro = reduce ? 1 : ease(THREE.MathUtils.clamp((t - 0.15 - i * 0.09) / 1.1, 0, 1));
    p.pivot.position.y = -(1 - intro) * 0.9;
    p.pivot.scale.setScalar(0.7 + 0.3 * intro);
  });
  key.position.set(targetX * 0.3 + 2, targetY * 0.3 + 3, 7);
  fill.position.set(targetX * 0.7, targetY * 0.7, 5);
  renderer.render(scene, camera);
}

let ready = false, raf = 0;
function loop() {
  if (raf || reduce) return;
  const tick = () => {
    if (!visible || document.hidden) { raf = 0; return; }
    render();
    if (!ready) { ready = true; canvas.classList.add('is-ready'); dispatchEvent(new Event('palecx:title-ready')); }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });
resize();
if (reduce) { canvas.classList.add('is-ready'); dispatchEvent(new Event('palecx:title-ready')); } else { loop(); }
