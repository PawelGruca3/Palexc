/* Front page: the glass cube between the hands. 27 small glass blocks drawn with WebGL2 (no libraries).
   The whole cube tumbles slowly in every direction while single layers turn, like a puzzle cube.
   Colours: PALETTE. Brightness: LIGHT. Speed of the tumble: SPIN. Pause between turns: PAUSE. */
(() => {
  const slot = document.querySelector('.hero__object');
  if (!slot) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas');
  canvas.className = 'cube';
  canvas.setAttribute('aria-hidden', 'true');
  const still = () => { // no WebGL2: a still picture of the same cube
    const img = new Image(); img.src = 'assets/cube.webp'; img.alt = ''; img.className = 'cube is-on'; canvas.remove(); slot.append(img);
  };
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) return still();
  slot.append(canvas);

  const SPIN = 0.5, TURN = 1050, PAUSE = 650;

  /* two colours per glass: straight through, and at a slant */
  const PALETTE = [
    [[.05, .12, .38], [.10, .23, .60]],  // 0 navy
    [[.66, .85, 1.0], [.36, .66, 1.0]],  // 1 ice to sky
    [[.10, .27, .64], [.20, .42, .78]],  // 2 deep blue
    [[.23, .62, .98], [.38, .69, .97]],  // 3 the page's accent blue
    [[.41, .36, .80], [.50, .48, .88]],  // 4 violet
    [[.50, .75, 1.0], [.30, .56, .92]],  // 5 pale blue
    [[.20, .40, .72], [.32, .54, .86]],  // 6 steel
    [[.76, .90, 1.0], [.54, .75, 1.0]],  // 7 clear
    [[.54, .64, .96], [.46, .54, .94]],  // 8 periwinkle
  ];
  const LIGHT = 0.76; // overall brightness, kept low so the headline and the button stand out first
  const MILK = [.25, 1, .1, .9, .35, .9, .05, .85, .6]; // 0 clear, 1 frosted
  // glass per outer side: rows from the top, left to right
  const FRONT = [0, 1, 2, 3, 4, 1, 5, 3, 6], RIGHT = [8, 8, 7, 1, 8, 7, 1, 6, 7], BOTTOM = [6, 3, 8, 8, 8, 6, 4, 7, 8];
  const BACK = [3, 5, 0, 1, 2, 8, 4, 7, 3], LEFT = [2, 3, 1, 5, 0, 8, 7, 4, 3], TOP = [1, 4, 3, 8, 7, 5, 2, 1, 0];

  const VS = `#version 300 es
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN;
  layout(location=2) in vec3 iX; layout(location=3) in vec3 iY; layout(location=4) in vec3 iZ; layout(location=5) in vec3 iC;
  layout(location=6) in vec3 iA; layout(location=7) in vec3 iB;
  uniform mat3 uR; uniform vec2 uCam; uniform float uS;
  out vec3 vP, vN, vW; flat out mat3 vM; flat out vec3 vA, vB, vC;
  void main(){
    mat3 M = uR * mat3(iX, iY, iZ);
    vec3 w = uR * iC + M * aP;
    vP = aP; vN = aN; vW = w; vM = M; vA = iA; vB = iB; vC = iC;
    float z = uCam.x - w.z * uS;
    gl_Position = vec4(w.xy * uS * uCam.y, (z - uCam.x) * .2 * z, z);
  }`;
  const FS = `#version 300 es
  precision highp float;
  in vec3 vP, vN, vW; flat in mat3 vM; flat in vec3 vA, vB, vC;
  uniform vec3 uPal[18]; uniform float uMilk[9], uCamD, uH;
  out vec4 o;
  vec3 lin(vec3 c){ return c * c * (.3 * c + .7); }
  float box(vec3 d, vec3 c, vec3 up, vec2 s, float e){           // a studio lamp: soft rectangle seen in direction d
    c = normalize(c); vec3 r = normalize(cross(up, c)), u = cross(c, r);
    float k = dot(d, c); if (k <= 0.) return 0.;
    vec2 q = abs(vec2(dot(d, r), dot(d, u)) / k) - s;
    return smoothstep(e, -e, q.x) * smoothstep(e, -e, q.y);
  }
  vec3 room(vec3 d, float e){                                    // what the glass mirrors
    vec3 c = mix(vec3(.012, .02, .06), vec3(.09, .15, .32), smoothstep(-.7, .9, d.y));
    c += vec3(1.65, 1.8, 2.0) * box(d, vec3(.75, .55, .55), vec3(0, 1, 0), vec2(.34, .62), e);
    c += vec3(.75, 1.0, 1.55) * box(d, vec3(-.55, .85, .35), vec3(0, 0, 1), vec2(.75, .16), e);
    c += vec3(.55, .60, 1.5) * box(d, vec3(-.9, -.25, .5), vec3(0, 1, 0), vec2(.14, .9), e);
    c += vec3(.65, .85, 1.3) * box(d, vec3(.25, -.95, .35), vec3(0, 0, 1), vec2(.8, .22), e);
    return c;
  }
  float glow(vec3 d){                                            // the soft light that shines through the glass
    return .64 + .40 * dot(d, normalize(vec3(.74, .22, -.40))) + .06 * d.y;
  }
  int glass(vec3 n){                                             // which glass belongs to the side facing n
    vec3 a = abs(n);
    float i = a.x > a.y && a.x > a.z ? (n.x > 0. ? vA.x : vB.x) : a.y > a.z ? (n.y > 0. ? vA.y : vB.y) : (n.z > 0. ? vA.z : vB.z);
    return int(i + .5);
  }
  vec3 tint(int g, float t){ return mix(lin(uPal[g * 2]), lin(uPal[g * 2 + 1]), clamp(t, 0., 1.)); }
  // leave the block from p along d: exit point, side, and how close to an inner edge
  vec3 leave(vec3 p, vec3 d, out vec3 n, out float rim){
    vec3 s = sign(d) * uH, t = (s - p) / (abs(d) + 1e-5) * sign(d);
    t = abs(t);
    float m = min(t.x, min(t.y, t.z));
    n = m == t.x ? vec3(sign(d.x), 0, 0) : m == t.y ? vec3(0, sign(d.y), 0) : vec3(0, 0, sign(d.z));
    vec3 q = p + d * m, g = uH - abs(q) + abs(n) * 9.;
    rim = min(g.x, min(g.y, g.z));
    return q;
  }
  void main(){
    vec3 N = normalize(vM * normalize(vN)), V = normalize(vec3(0, 0, uCamD) - vW);
    vec3 a = abs(vP), side = a.x > a.y && a.x > a.z ? vec3(sign(vP.x), 0, 0) : a.y > a.z ? vec3(0, sign(vP.y), 0) : vec3(0, 0, sign(vP.z));
    float nv = clamp(dot(N, V), 0., 1.), F = .045 + .955 * pow(1. - nv, 5.);
    int g0 = glass(side);

    // through the glass
    vec3 rd = refract(-V, normalize(mix(N, vM * side, .55)), 1. / 1.42), ld = transpose(vM) * rd;
    vec3 n1, n2; float r1, r2;
    vec3 p = clamp(vP, -uH, uH);
    vec3 q1 = leave(p, ld, n1, r1);
    vec3 l2 = reflect(ld, n1);
    vec3 q2 = leave(q1 * .999, l2, n2, r2);
    vec3 w1 = vM * n1, d2 = vM * l2;
    float milk = uMilk[g0], open = 1. - milk;                   // frosted glass hides its inside, clear glass shows it
    vec3 down = normalize(vec3(.22, -1., .15));
    float grad = smoothstep(-.62, .66, dot(vM * vP, down) / uH - .12);   // the colour drifts across each block
    float slant = 1. - abs(dot(ld, side));
    vec3 c = tint(g0, grad * mix(.45, 1., milk) + slant * .35 - .10);
    bool back = dot(n1, side) < -.5;
    vec3 inner = tint(glass(n1), 1. - grad);
    if (!back) c = mix(c, c * .50 + inner * .34, .30 + .55 * open);      // looking out through a neighbouring side
    float light = glow(vM * side * .30 + rd * .85);
    float key = dot(vM * side, normalize(vec3(.80, .42, .42)));    // sides turned to the lamp are bright, the others fall into shade
    c *= (.46 + .80 * light * light) * mix(.50, 1.24, smoothstep(-.62, .62, key));
    c *= mix(1., .74 + .40 * glow(w1), back ? 0. : open);
    c *= 1. - .16 * open * smoothstep(.5, -.9, dot(vM * q1, down) / uH);
    c += tint(g0, .3) * room(d2, .12) * (.05 + .13 * open);     // light bouncing inside
    c += room(vM * reflect(ld, side), .05) * .02;
    float px = fwidth(vP.x) + fwidth(vP.y) + fwidth(vP.z);
    float e1 = max(.026, px * 1.2), k = open * .8 + .12;
    c *= 1. - .34 * k * smoothstep(e1, .0, r1);                 // rounded inner edges: a dark and a bright line
    c += (c * .55 + vec3(.035, .05, .09)) * smoothstep(e1, .0, abs(r1 - .05)) * .42 * k;
    c += vec3(.07, .10, .18) * smoothstep(e1, .0, r2) * .16 * open;

    // on the surface
    vec3 R = reflect(-V, N);
    float bev = 1. - smoothstep(.90, .999, dot(normalize(vN), side));
    c = mix(c, c * .50 + vec3(.07, .11, .30) * .45, bev * .8);
    c += room(R, .10) * (F * 1.1 + .045);
    c += room(R, .22) * bev * .20;                              // light catches the polished edges
    c *= ${LIGHT.toFixed(2)};
    c = c * (1. + c * .16) / (1. + c * .20);
    o = vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.12)), 1.);
  }`;

  /* a box with rounded edges */
  const HALF = 0.494, BEVEL = 0.030;
  function block() {
    const s = [-HALF], inner = HALF - BEVEL, v = [], idx = [];
    for (let i = 1; i <= 4; i++) s.push(-inner - BEVEL * Math.cos((i / 4) * Math.PI / 2) * (i < 4 ? 1 : 0));
    s.push(...s.slice().reverse().map((x) => -x));
    const m = s.length;
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      const base = v.length / 6;
      for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) {
        const p = [0, 0, 0]; p[ax] = sg * HALF; p[(ax + 1) % 3] = s[i]; p[(ax + 2) % 3] = s[j];
        const c = p.map((x) => Math.max(-inner, Math.min(inner, x))), d = p.map((x, k) => x - c[k]), l = Math.hypot(...d);
        v.push(...c.map((x, k) => x + (d[k] / l) * BEVEL), ...d.map((x) => x / l));
      }
      for (let i = 0; i < m - 1; i++) for (let j = 0; j < m - 1; j++) {
        const a = base + i * m + j, q = [a, a + m, a + 1, a + 1, a + m, a + m + 1];
        idx.push(...(sg > 0 ? q : [q[0], q[2], q[1], q[3], q[5], q[4]]));
      }
    }
    return [new Float32Array(v), new Uint16Array(idx)];
  }

  /* 3 x 3 matrices, columns first */
  const mul = (a, b) => { const o = []; for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o.push(a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]); return o; };
  const app = (a, v) => [0, 1, 2].map((r) => a[r] * v[0] + a[3 + r] * v[1] + a[6 + r] * v[2]);
  function rot([x, y, z], t) {
    const c = Math.cos(t), s = Math.sin(t), k = 1 - c;
    return [c + x * x * k, y * x * k + z * s, z * x * k - y * s, x * y * k - z * s, c + y * y * k, z * y * k + x * s, x * z * k + y * s, y * z * k - x * s, c + z * z * k];
  }
  function tidy(m) { // keep a long-running rotation free of rounding errors
    const u = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const a = u(m.slice(0, 3)), z = u(cr(a, m.slice(3, 6)));
    return [...a, ...cr(z, a), ...z];
  }

  const blocks = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    const any = (k) => (x * 5 + y * 7 + z * 11 + k * 4 + 90) % 9;
    blocks.push({
      p: [x, y, z], m: [1, 0, 0, 0, 1, 0, 0, 0, 1],
      a: [x === 1 ? RIGHT[(1 - y) * 3 + 1 - z] : any(1), y === 1 ? TOP[(z + 1) * 3 + x + 1] : any(2), z === 1 ? FRONT[(1 - y) * 3 + x + 1] : any(3)],
      b: [x === -1 ? LEFT[(1 - y) * 3 + z + 1] : any(4), y === -1 ? BOTTOM[(1 - z) * 3 + x + 1] : any(5), z === -1 ? BACK[(1 - y) * 3 + 1 - x] : any(6)],
    });
  }

  let U, vao, count, inst;
  const data = new Float32Array(27 * 18);
  function setup() {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.warn('cube:', gl.getAttachedShaders(pr).map((s) => gl.getShaderInfoLog(s)).join(''));
      return false;
    }
    gl.useProgram(pr);
    U = Object.fromEntries(['uR', 'uCam', 'uS', 'uPal', 'uMilk', 'uCamD', 'uH'].map((n) => [n, gl.getUniformLocation(pr, n)]));
    const [v, i] = block(); count = i.length;
    vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    for (const k of [0, 1]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 24, k * 12); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW);
    inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    for (let k = 0; k < 6; k++) { gl.enableVertexAttribArray(2 + k); gl.vertexAttribPointer(2 + k, 3, gl.FLOAT, false, 72, k * 12); gl.vertexAttribDivisor(2 + k, 1); }
    gl.uniform3fv(U.uPal, new Float32Array(PALETTE.flat(2)));
    gl.uniform1fv(U.uMilk, new Float32Array(MILK));
    gl.uniform1f(U.uH, HALF);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0);
    return true;
  }
  if (!setup()) return still();

  /* starting pose, and the turn in progress */
  let pose = tidy([.894, .400, .186, -.320, .873, -.377, -.316, .280, .908]);
  let turn = null, wait = 1500, last = -1, time = 0;
  const D = 24, R = 2.62, ZOOM = Math.sqrt(D * D - R * R) / R;
  const ease = (t) => (t < .5 ? 8 * t ** 4 : 1 - 8 * (1 - t) ** 4);

  function step(ms) {
    const dt = ms / 1000; time += dt;
    // the axis itself wanders, so over time the cube rolls every way
    const w = [Math.sin(time * .37 + .4) * .9, Math.cos(time * .29) * 1.0, Math.sin(time * .23 + 2.2) * .8], l = Math.hypot(...w) || 1;
    pose = tidy(mul(rot(w.map((x) => x / l), SPIN * dt), pose));
    if (turn) {
      turn.t += ms;
      if (turn.t >= TURN) {
        const q = rot(turn.axis, turn.by).map(Math.round);
        for (const b of blocks) if (b.p[turn.ax] === turn.layer) { b.p = app(q, b.p); b.m = mul(q, b.m); }
        turn = null; wait = PAUSE;
      }
    } else if ((wait -= ms) <= 0) {
      let ax; do ax = Math.floor(Math.random() * 3); while (ax === last);
      last = ax;
      const axis = [0, 0, 0]; axis[ax] = 1;
      turn = { ax, axis, layer: Math.floor(Math.random() * 3) - 1, by: (Math.random() < .5 ? -1 : 1) * Math.PI / 2, t: 0 };
    }
  }
  function draw() {
    const q = turn && rot(turn.axis, turn.by * ease(Math.min(1, turn.t / TURN)));
    blocks.forEach((b, i) => {
      const on = q && b.p[turn.ax] === turn.layer;
      data.set(on ? mul(q, b.m) : b.m, i * 18); data.set(on ? app(q, b.p) : b.p, i * 18 + 9);
      data.set(b.a, i * 18 + 12); data.set(b.b, i * 18 + 15);
    });
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    gl.uniformMatrix3fv(U.uR, false, pose);
    gl.uniform2f(U.uCam, D, ZOOM); gl.uniform1f(U.uCamD, D); gl.uniform1f(U.uS, 1);
    gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0, 27);
  }

  let raf = 0, before = 0, visible = true;
  const frame = (now) => {
    raf = 0;
    if (gl.isContextLost()) return;
    if (!reduce) step(Math.min(50, before ? now - before : 16));
    before = now;
    draw();
    if (!reduce && visible && !document.hidden) raf = requestAnimationFrame(frame);
    else before = 0;
  };
  const run = () => { if (!raf) raf = requestAnimationFrame(frame); };
  new ResizeObserver(() => {
    const d = Math.min((devicePixelRatio || 1) * 1.6, 3), s = Math.min(1200, Math.round(canvas.clientWidth * d)); // drawn larger than shown: smoother edges
    if (!s || s === canvas.width) return;
    canvas.width = canvas.height = s; run();
  }).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) run(); }).observe(canvas);
  document.addEventListener('visibilitychange', run);
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { if (setup()) run(); });
  canvas.classList.add('is-on');
  run();
})();
