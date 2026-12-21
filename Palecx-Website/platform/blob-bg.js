/* Earnings page: a dark glass blob drifts slowly behind the content.
   One picture, bent by two very slow sine fields in a WebGL shader; black is dropped so only the highlights show.
   Still picture if WebGL is missing or the visitor prefers reduced motion. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let canvas, gl, uT, ready = false, wanted = false, raf = 0, t0 = performance.now();

  const vs = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const fs = `precision mediump float;
varying vec2 v;uniform sampler2D tex;uniform float t;
void main(){
  vec2 u=v-.5;
  float a=sin(u.y*5.+t*.45)*.5+sin(u.x*3.+u.y*2.-t*.3)*.5;
  float b=sin(u.x*5.-t*.4+a)*.5+sin((u.x-u.y)*4.+t*.27)*.5;
  vec2 d=vec2(a,b)*.022;
  float breathe=1.+sin(t*.28)*.02;
  vec2 uv=(u+d)/breathe+.5;
  vec3 c=texture2D(tex,vec2(uv.x,1.-uv.y)).rgb;
  c=max(c-.03,0.)/.97;
  float m=max(c.r,max(c.g,c.b));
  vec2 e=min(v,1.-v);
  float fade=smoothstep(0.,.1,min(e.x,e.y));
  gl_FragColor=vec4(c*fade,m*fade);
}`;

  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.round(canvas.clientWidth * dpr) || 1, h = Math.round(w * 3 / 4);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const draw = (now) => {
    gl.uniform1f(uT, reduce ? 0 : (now - t0) / 1000);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const frame = (now) => { raf = 0; if (!wanted || document.hidden) return; draw(now); raf = requestAnimationFrame(frame); };
  const start = () => { if (!raf && ready && wanted && !reduce && !document.hidden) raf = requestAnimationFrame(frame); };

  function init() {
    canvas = document.createElement('canvas');
    canvas.className = 'pf-blob';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(canvas);
    gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) { canvas.replaceWith(Object.assign(new Image(), { src: 'assets/blob-dark.jpg', className: 'pf-blob pf-blob--still', alt: '' })); canvas = document.querySelector('.pf-blob'); ready = true; sync(); return; }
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
    uT = gl.getUniformLocation(prog, 't');
    gl.clearColor(0, 0, 0, 0);
    const img = new Image();
    img.onload = () => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      ready = true; size(); draw(performance.now()); sync();
    };
    img.src = 'assets/blob-dark.jpg';
    new ResizeObserver(() => { if (ready && gl) { size(); draw(performance.now()); } }).observe(canvas);
    document.addEventListener('visibilitychange', start);
  }
  let dim = false;
  function sync() { if (canvas && ready) { canvas.classList.toggle('is-on', wanted); canvas.classList.toggle('is-dim', dim); } start(); }

  window.PFBlob = { show(on, soft) { wanted = !!on; dim = !!soft; if (wanted && !canvas) init(); else sync(); } };
})();
