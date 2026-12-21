/* Hero background: the waves photo, gently rippled by a WebGL shader so the silk looks like it is flowing.
   Falls back to the plain CSS background image if WebGL is missing or the visitor prefers reduced motion. */
(() => {
  const hero = document.getElementById('top');
  if (!hero || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'hero__waves';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' })
    || canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;
  const isGL2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;

  const vs = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const fs = `precision mediump float;
varying vec2 v;uniform sampler2D tex;uniform float t;uniform vec2 sc;uniform vec2 off;
void main(){
  vec2 u=v;
  // Slow, layered sine fields bend the picture; the second field is fed by the first so it never looks like a repeat.
  float a=sin(u.x*5.2+u.y*3.1+t*.35);
  float b=sin(u.y*6.4-u.x*2.3+t*.28+a*1.3);
  float c=sin((u.x+u.y)*3.6-t*.22+b);
  vec2 d=vec2(a*.5+c*.5,b*.5+a*.3)*.021;
  vec2 uv=(u+d-.5)*sc+.5+off;
  vec3 col=texture2D(tex,vec2(uv.x,1.-uv.y)).rgb;
  // Light slides across the folds a little as they move.
  col*=1.+(b*.5+c*.5)*.28+a*.06;
  // A cool blue cast on the lit folds only; the shadows stay neutral black.
  float lum=dot(col,vec3(.3,.5,.2));
  col+=vec3(.0,.05,.16)*smoothstep(.12,.55,lum);
  gl_FragColor=vec4(col,1.);
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uT = gl.getUniformLocation(prog, 't'), uSc = gl.getUniformLocation(prog, 'sc'), uOff = gl.getUniformLocation(prog, 'off');

  const img = new Image();
  let ready = false, iw = 1, ih = 1, w = 0, h = 0;
  const fit = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const r = hero.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width * dpr)); h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    // background-size: cover, centred; the 4% inset keeps the rippled edges inside the picture.
    const k = Math.max(w / iw, h / ih), vis = [w / (iw * k), h / (ih * k)];
    gl.uniform2f(uSc, vis[0] * 0.92, vis[1] * 0.92);
    gl.uniform2f(uOff, 0, 0);
  };
  let raf = 0, on = true, t0 = performance.now();
  const frame = (now) => {
    raf = 0;
    if (!on || document.hidden) return;
    gl.uniform1f(uT, (now - t0) / 1000 * 1.8);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    raf = requestAnimationFrame(frame);
  };
  const start = () => { if (!raf && ready && on && !document.hidden) raf = requestAnimationFrame(frame); };

  img.onload = () => {
    iw = img.naturalWidth; ih = img.naturalHeight;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    if (isGL2) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    hero.insertBefore(canvas, hero.firstChild);
    ready = true; fit();
    gl.uniform1f(uT, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    canvas.classList.add('is-ready');
    start();
  };
  img.src = 'assets/waves.jpg';

  new ResizeObserver(() => { if (ready) { fit(); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }).observe(hero);
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) start(); }).observe(hero);
  document.addEventListener('visibilitychange', start);
})();
