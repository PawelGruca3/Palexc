/* Hero: a flowing blue aura behind the robot. Thin strands of light drift outward around the figure and slowly
   bend, like aurora ribbons, instead of a soft glow. It is drawn at half resolution (the strands are soft anyway)
   and sits behind the title and the figure. Not drawn for reduced motion or without WebGL. */
(() => {
  const hero = document.getElementById('top');
  const fig = hero && hero.querySelector('.hero__figure');
  if (!hero || !fig || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'hero__aura';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;

  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 res;uniform vec2 c;uniform float h;uniform float t;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
  vec2 p=(gl_FragCoord.xy-c)/h;                  // 1.0 = the figure's height
  p.y*=.92;
  float r=length(p);
  float a=atan(p.y,p.x);
  // A slow swirl bends the strands; they stream outward as time passes.
  float sw=a+sin(r*3.2-t*.35)*.35+sin(a*2.+t*.2)*.18;
  vec2 q=vec2(cos(sw),sin(sw))*2.2;
  float n=fbm(q+vec2(0.,-r*2.6+t*.22));
  float n2=fbm(q*1.7+vec2(5.3,r*3.4-t*.3));
  float ridge=pow(1.-abs(2.*n-1.),6.);          // thin bright strands
  float soft=pow(1.-abs(2.*n2-1.),2.);           // broader sheets between them
  float band=smoothstep(.2,.34,r)*pow(smoothstep(.66,.28,r),1.4);   // clear of the body, fading outward
  float k=(ridge*1.05+soft*.05)*band;
  vec3 blue=vec3(.23,.62,.98),violet=vec3(.62,.42,.98);
  vec3 col=mix(blue,violet,smoothstep(.45,.95,n2+(p.y<0.?.12:0.)));
  col=mix(col,vec3(.7,.88,1.),ridge*ridge*.35);
  float al=clamp(k*.8,0.,1.);
  gl_FragColor=vec4(col*al,al);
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
  const U = (n) => gl.getUniformLocation(prog, n);
  const uRes = U('res'), uC = U('c'), uH = U('h'), uT = U('t');
  gl.clearColor(0, 0, 0, 0);

  const SCALE = 0.5;
  const fit = () => {
    const hr = hero.getBoundingClientRect(), fr = fig.getBoundingClientRect();
    const w = Math.max(1, Math.round(hr.width * SCALE)), h = Math.max(1, Math.round(hr.height * SCALE));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uRes, w, h);
    // Centre on the upper chest of the figure; y is measured upwards in the shader.
    gl.uniform2f(uC, (fr.left + fr.width / 2 - hr.left) * SCALE, (hr.bottom - (fr.top + fr.height * 0.4)) * SCALE);
    gl.uniform1f(uH, fr.height * SCALE);
  };
  let raf = 0, on = true, ready = false;
  const t0 = performance.now();
  const frame = (now) => {
    raf = 0;
    if (!on || document.hidden) return;
    gl.uniform1f(uT, (now - t0) / 1000);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    raf = requestAnimationFrame(frame);
  };
  const start = () => { if (!raf && ready && on && !document.hidden) raf = requestAnimationFrame(frame); };
  const go = () => {
    if (ready) return;
    ready = true;
    hero.insertBefore(canvas, hero.firstChild);
    fit();
    canvas.classList.add('is-ready');
    start();
  };
  if (fig.complete && fig.naturalWidth) go(); else fig.addEventListener('load', go, { once: true });
  new ResizeObserver(() => { if (ready) fit(); }).observe(hero);
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) start(); }).observe(hero);
  document.addEventListener('visibilitychange', start);
})();
