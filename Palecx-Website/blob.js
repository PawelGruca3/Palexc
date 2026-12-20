/* Verification section: a dotted blob sits behind the phone and moves like slow water.
   The picture is bent by layered sine fields in a WebGL shader; black is dropped so only the dots show.
   Static picture if WebGL is missing or the visitor prefers reduced motion. */
(() => {
  const stage = document.querySelector('.verify__stage');
  if (!stage) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas');
  canvas.className = 'verify__blob';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) { stage.prepend(Object.assign(new Image(), { src: 'assets/blob.jpg', className: 'verify__blob verify__blob--still', alt: '' })); return; }

  const vs = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const fs = `precision mediump float;
varying vec2 v;uniform sampler2D tex;uniform float t;
void main(){
  vec2 u=v-.5;
  float r=length(u);
  // Smooth, slow swell: two crossing waves bend the dots, and the whole blob breathes a little.
  float a=sin(u.y*7.+t*.9)*.5+sin(u.x*4.+u.y*3.-t*.6)*.5;
  float b=sin(u.x*7.-t*.8+a)*.5+sin((u.x-u.y)*5.+t*.5)*.5;
  vec2 d=vec2(a,b)*.022;
  float breathe=1.+sin(t*.55)*.018;
  vec2 uv=(u+d)/breathe*.9+.5;
  vec3 c=texture2D(tex,vec2(uv.x,1.-uv.y)).rgb;
  c=max(c-.035,0.)/.965;
  float m=max(c.r,max(c.g,c.b));
  float fade=smoothstep(.5,.34,r);          // keep the edge of the square invisible
  c*=1.+b*.14;
  gl_FragColor=vec4(c*fade,m*fade);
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
  const uT = gl.getUniformLocation(prog, 't');
  gl.clearColor(0, 0, 0, 0);

  let ready = false, on = true, raf = 0;
  const t0 = performance.now();
  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr) || 1;
    if (canvas.width !== w || canvas.height !== w) { canvas.width = w; canvas.height = w; }
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const draw = (now) => {
    gl.uniform1f(uT, reduce ? 0 : (now - t0) / 1000);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const frame = (now) => { raf = 0; if (!on || document.hidden) return; draw(now); raf = requestAnimationFrame(frame); };
  const start = () => { if (!raf && ready && on && !reduce && !document.hidden) raf = requestAnimationFrame(frame); };

  const img = new Image();
  img.onload = () => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    stage.prepend(canvas);
    ready = true; size(); draw(performance.now());
    canvas.classList.add('is-ready');
    start();
  };
  img.src = 'assets/blob.jpg';
  new ResizeObserver(() => { if (ready) { size(); draw(performance.now()); } }).observe(stage);
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) start(); }).observe(stage);
  document.addEventListener('visibilitychange', start);
})();
