/* Front page: the two dotted hands. They reach in from the sides, then drift very slightly and lean toward the pointer.
   Dots near the pointer swell and settle again, each one on its own (GROW and PUSH below).
   The dots come from hands-data.js (see tools/hands). The space between the fingertips is .hero__object: it is
   sized and placed here, and cube.js draws the glass cube in it. */
(() => {
  const hero = document.getElementById('top');
  const canvas = hero && hero.querySelector('.hands');
  const data = window.PALECX_HANDS;
  if (!canvas || !data) return;
  const stage = hero.querySelector('.hero__stage');
  const slot = hero.querySelector('.hero__object');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;

  /* six bytes per dot: column, row, size, red, green, blue */
  const hands = {};
  for (const [name, h] of Object.entries(data)) {
    const raw = atob(h.dots), dots = [];
    for (let i = 0; i < raw.length; i += 6) dots.push([0, 1, 2, 3, 4, 5].map((k) => raw.charCodeAt(i + k)));
    hands[name] = { ...h, dots };
  }

  /* one round point per dot, drawn by the graphics card */
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
  const flat = gl ? null : canvas.getContext('2d'); // no WebGL2: the hands are drawn once and stand still
  const GROW = 0.32, PUSH = 0.13, DOT = 0.43; // how much a dot grows, how far the dots move apart, size at rest (0.5 = touching)
  const VS = `#version 300 es
  layout(location=0) in vec3 aPos; layout(location=1) in vec3 aCol; layout(location=2) in float aNear;
  uniform vec2 uSize, uMove, uPointer; uniform float uDpr, uReach, uAlpha;
  out vec3 vCol; out float vR; out float vA;
  void main(){
    vec2 away = aPos.xy - uPointer; float d = length(away); // the dots spread as they grow, so they never run together
    vec2 p = aPos.xy + uMove + away * aNear * ${PUSH.toFixed(2)} * min(1., uReach / max(d, .001));
    float r = aPos.z * (1. + ${GROW.toFixed(2)} * aNear) * uDpr;
    vR = r; vA = uAlpha; vCol = min(aCol * (1. + .10 * aNear), vec3(1));
    gl_PointSize = 2. * r + 2.;
    gl_Position = vec4(p / uSize * vec2(2, -2) + vec2(-1, 1), 0, 1);
  }`;
  const FS = `#version 300 es
  precision highp float;
  in vec3 vCol; in float vR, vA; out vec4 o;
  void main(){
    float d = length(gl_PointCoord - .5) * (2. * vR + 2.);
    float a = clamp(vR + .5 - d, 0., 1.) * vA;
    if (a <= 0.) discard;
    o = vec4(vCol * a, a);
  }`;
  let U = null;
  function setup() {
    const pr = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const sh = gl.createShader(t); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(pr, sh); }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.warn('hands:', gl.getProgramInfoLog(pr)); return; }
    gl.useProgram(pr);
    U = Object.fromEntries(['uSize', 'uMove', 'uPointer', 'uDpr', 'uReach', 'uAlpha'].map((n) => [n, gl.getUniformLocation(pr, n)]));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
  }
  function buffer(loc, arr, size, use) {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, use);
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    return b;
  }

  let W = 0, H = 0, dpr = 1, pieces = [], narrow = false, reach = 90;
  /* The hands are drawn for a page 723 units wide (see tools/hands/make.py): the robot belongs to the left edge,
     the human to the right edge. Fingertips, in those units: */
  const PAGE = 723, ROBOT = [262, 283], HUMAN = [470, 319];
  function layout() {
    W = hero.clientWidth; H = hero.clientHeight;
    dpr = Math.min(devicePixelRatio || 1, W < 900 ? 3 : 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const top = stage.offsetTop, h = stage.offsetHeight;
    narrow = W < 900;
    let k, robotY, humanY; // scale, and how far down each hand is moved
    if (narrow) {
      // phones: one hand above the other, with room for the cube in between
      k = Math.min((W * 0.56) / ROBOT[0], h / 428);
      robotY = top + (h - 428 * k) / 2 - 177 * k;
      humanY = robotY + 115 * k;
    } else {
      k = Math.min(W / PAGE, H / 380);
      humanY = Math.min(0, H - 456 * k); // shorter screens: move up so the thumb stays in view
      robotY = humanY + 11 * k;
    }
    const make = (d, x0, y0, side) => {
      const p = d.pitch * k, n = d.dots.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), box = [1e9, 1e9, -1e9, -1e9];
      d.dots.forEach(([c, r, s, ...rgb], i) => {
        const x = x0 + d.x * k + c * p, y = y0 + d.y * k + r * p;
        pos.set([x, y, p * DOT * s / 255], i * 3); col.set(rgb.map((v) => v / 255), i * 3);
        box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
      });
      const hand = { side, n, pos, col, box, near: new Float32Array(n), busy: false };
      if (gl && U) {
        hand.vao = gl.createVertexArray(); gl.bindVertexArray(hand.vao);
        hand.bufs = [buffer(0, pos, 3, gl.STATIC_DRAW), buffer(1, col, 3, gl.STATIC_DRAW), buffer(2, hand.near, 1, gl.DYNAMIC_DRAW)];
      }
      return hand;
    };
    for (const h of pieces) if (h.vao) { gl.deleteVertexArray(h.vao); h.bufs.forEach((b) => gl.deleteBuffer(b)); }
    reach = Math.max(56, Math.min(130, 46 * k));
    const right = W - PAGE * k;
    pieces = [make(hands.robot, 0, robotY, -1), make(hands.human, right, humanY, 1)];
    const midX = (ROBOT[0] * k + right + HUMAN[0] * k) / 2 + (narrow ? W * 0.11 : 0);
    // between the fingertips, with a clear gap to the button above and to the end of the first screen
    const gap = Math.max(48, Math.min(80, H * 0.07));
    const size = Math.max(0, Math.round(Math.min(narrow ? 140 * k : 126 * k, 400, h - gap - 32)));
    const midY = Math.max(top + gap + size / 2, narrow ? 368 * k + robotY : 322 * k + humanY);
    slot.style.width = slot.style.height = size + 'px';
    slot.style.left = Math.round(midX) + 'px';
    slot.style.top = Math.round(midY) + 'px';
  }

  const ENTER = 2200;
  let start = 0, before = 0, raf = 0, visible = true, mx = 0, my = 0, tx = 0, ty = 0;
  /* the pointer the dots react to: it follows the real one a little behind, which keeps quick moves fluid */
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, on: false, was: false };

  /* every dot has its own value from 0 (at rest) to 1: quick to rise, slow to settle */
  function react(h, ox, oy, dt) {
    const x = ptr.x - ox, y = ptr.y - oy, R = reach;
    const close = ptr.on && x > h.box[0] - R && x < h.box[2] + R && y > h.box[1] - R && y < h.box[3] + R;
    if (!close && !h.busy) return;
    const up = 1 - Math.exp(-dt * 11), down = 1 - Math.exp(-dt * 3.6), { near, pos, n } = h;
    let most = 0;
    for (let i = 0; i < n; i++) {
      let goal = 0;
      if (close) {
        const dx = pos[i * 3] - x, dy = pos[i * 3 + 1] - y, q = 1 - (dx * dx + dy * dy) / (R * R);
        if (q > 0) goal = q * q * (3 - 2 * q);
      }
      const v = near[i];
      if (goal === 0 && v === 0) continue;
      const w = v + (goal - v) * (goal > v ? up : down);
      near[i] = w < 0.002 && goal === 0 ? 0 : w;
      if (near[i] > most) most = near[i];
    }
    h.busy = most > 0;
    gl.bindBuffer(gl.ARRAY_BUFFER, h.bufs[2]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, near);
  }

  function draw(now) {
    if (flat) {
      flat.setTransform(dpr, 0, 0, dpr, 0, 0); flat.clearRect(0, 0, W, H);
      for (const h of pieces) for (let i = 0; i < h.n; i++) {
        flat.fillStyle = `rgb(${[0, 1, 2].map((k) => Math.round(h.col[i * 3 + k] * 255))})`;
        flat.beginPath(); flat.arc(h.pos[i * 3], h.pos[i * 3 + 1], h.pos[i * 3 + 2], 0, Math.PI * 2); flat.fill();
      }
      return;
    }
    if (!U || gl.isContextLost()) return;
    if (!start) start = now;
    const dt = Math.min(0.05, before ? (now - before) / 1000 : 0.016); before = now;
    const p = reduce ? 1 : Math.min(1, (now - start) / ENTER);
    const e = 1 - Math.pow(1 - p, 4);
    const t = reduce ? 0 : (now - start) / 1000;
    const lean = 1 - Math.exp(-dt * 2.8), follow = 1 - Math.exp(-dt * 15);
    mx += (tx - mx) * lean; my += (ty - my) * lean;
    if (ptr.on && !ptr.was) { ptr.x = ptr.tx; ptr.y = ptr.ty; }
    ptr.was = ptr.on;
    ptr.x += (ptr.tx - ptr.x) * follow; ptr.y += (ptr.ty - ptr.y) * follow;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U.uSize, W, H); gl.uniform1f(U.uDpr, dpr); gl.uniform1f(U.uReach, reach); gl.uniform1f(U.uAlpha, Math.min(1, p * 2.2));
    for (const h of pieces) {
      const drift = e * (narrow ? 0.6 : 1);
      const dx = h.side * (1 - e) * W * 0.3 + (h.side * Math.sin(t * 0.7) * 5 + mx * 12) * drift;
      const dy = (h.side * Math.cos(t * 0.53) * 4 + my * 9) * drift;
      react(h, dx, dy, dt);
      gl.bindVertexArray(h.vao);
      gl.uniform2f(U.uMove, dx, dy); gl.uniform2f(U.uPointer, ptr.x - dx, ptr.y - dy);
      gl.drawArrays(gl.POINTS, 0, h.n);
    }
  }
  const frame = (now) => {
    raf = 0;
    draw(now);
    if (!reduce && !flat && visible && !document.hidden) raf = requestAnimationFrame(frame);
    else before = 0;
  };
  const run = () => { if (!raf) raf = requestAnimationFrame(frame); };

  let relay = 0;
  new ResizeObserver(() => { cancelAnimationFrame(relay); relay = requestAnimationFrame(() => { layout(); run(); }); }).observe(hero);
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) run(); }).observe(hero);
  document.addEventListener('visibilitychange', run);
  if (!reduce && gl) {
    const at = (ev) => {
      const r = hero.getBoundingClientRect();
      ptr.tx = ev.clientX - r.left; ptr.ty = ev.clientY - r.top; ptr.on = ptr.ty < r.height;
      if (fine) { tx = ev.clientX / innerWidth - 0.5; ty = ev.clientY / innerHeight - 0.5; }
    };
    const off = () => { ptr.on = false; };
    addEventListener('pointermove', at, { passive: true });
    addEventListener('pointerdown', at, { passive: true });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (ev) => { if (ev.pointerType !== 'mouse') off(); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => { off(); tx = 0; ty = 0; });
  }
  if (gl) {
    canvas.addEventListener('webglcontextlost', (ev) => ev.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => { pieces = []; setup(); layout(); run(); });
    setup();
  }
  layout();
  run();
})();
