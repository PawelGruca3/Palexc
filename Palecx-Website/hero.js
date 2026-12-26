/* Front page: the two dotted hands. They reach in from the sides, then drift very slightly and lean toward the pointer.
   The dots come from hands-data.js (see tools/hands). The space between the fingertips is .hero__object: put your own
   object inside it in index.html and it is sized and placed here. */
(() => {
  const hero = document.getElementById('top');
  const canvas = hero && hero.querySelector('.hands');
  const data = window.PALECX_HANDS;
  if (!canvas || !data) return;
  const stage = hero.querySelector('.hero__stage');
  const slot = hero.querySelector('.hero__object');
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* six bytes per dot: column, row, coverage 0-9, red, green, blue */
  const hands = {};
  for (const [name, h] of Object.entries(data)) {
    const raw = atob(h.dots), dots = [];
    for (let i = 0; i < raw.length; i += 6) dots.push([0, 1, 2, 3, 4, 5].map((k) => raw.charCodeAt(i + k)));
    hands[name] = { ...h, dots };
  }

  /* each hand is drawn once into its own canvas; every frame only moves the two pictures */
  function sprite(h, pitch, dpr) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(h.cols * pitch * dpr); c.height = Math.ceil(h.rows * pitch * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    for (const [col, row, a, r, g, b] of h.dots) {
      const cx = col + 0.5;
      x.fillStyle = `rgb(${r},${g},${b})`;
      x.beginPath();
      x.arc(cx * pitch, (row + 0.5) * pitch, pitch * 0.44 * Math.min(1, 0.55 + a / 18), 0, Math.PI * 2);
      x.fill();
    }
    return c;
  }

  let W = 0, H = 0, dpr = 1, pieces = [], narrow = false;
  /* Sizes are in model units (see tools/hands/make.js). The reference layout is 2944 units wide, with the
     fingertips 862 units apart and the human one 160 units lower than the robot one. */
  function layout() {
    W = hero.clientWidth; H = hero.clientHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const top = stage.offsetTop, h = stage.offsetHeight;
    narrow = W < 900;
    let k, robotTip, humanTip;
    if (narrow) {
      // phones: the hands sit on two levels so they stay large
      k = clamp((W * 0.66) / 1000, 0.24, 0.55);
      robotTip = [W * 0.7, top + h * 0.34];
      humanTip = [W * 0.3, top + h * 0.66];
    } else {
      k = Math.max(W / 4400, Math.min(W / 2944, h / 560)); // never so small that an arm ends before the screen edge
      const y = top + Math.max(90 * k, Math.min(200 * k, h - 610 * k));
      robotTip = [W / 2 - 431 * k, y];
      humanTip = [W / 2 + 431 * k, y + 160 * k];
    }
    const make = (name, tipXY, side) => {
      const d = hands[name], pitch = d.unit * k;
      return { img: sprite(d, pitch, dpr), x: tipXY[0] - d.tip[0] * pitch, y: tipXY[1] - d.tip[1] * pitch,
        w: d.cols * pitch, h: d.rows * pitch, side };
    };
    pieces = [make('robot', robotTip, -1), make('human', humanTip, 1)];
    const midY = (robotTip[1] + humanTip[1]) / 2;
    // never so tall that it covers the button above
    const size = Math.max(0, Math.round(Math.min(narrow ? Math.min(W * 0.36, h * 0.3) : 862 * k * 0.72, 2 * (midY - top - 8))));
    slot.style.width = slot.style.height = size + 'px';
    slot.style.left = Math.round((robotTip[0] + humanTip[0]) / 2) + 'px';
    slot.style.top = Math.round(midY) + 'px';
  }

  const ENTER = 2200;
  let start = 0, raf = 0, visible = true, mx = 0, my = 0, tx = 0, ty = 0;
  function draw(now) {
    if (!start) start = now;
    const p = reduce ? 1 : Math.min(1, (now - start) / ENTER);
    const e = 1 - Math.pow(1 - p, 4);
    const t = reduce ? 0 : (now - start) / 1000;
    mx += (tx - mx) * 0.045; my += (ty - my) * 0.045;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = Math.min(1, p * 2.2);
    for (const s of pieces) {
      const drift = e * (narrow ? 0.6 : 1);
      const dx = s.side * (1 - e) * W * 0.3 + (s.side * Math.sin(t * 0.7) * 5 + mx * 12) * drift;
      const dy = (s.side * Math.cos(t * 0.53) * 4 + my * 9) * drift;
      ctx.drawImage(s.img, s.x + dx, s.y + dy, s.w, s.h);
    }
  }
  const frame = (now) => {
    raf = 0;
    draw(now);
    if (!reduce && visible && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const run = () => { if (!raf) raf = requestAnimationFrame(frame); };

  let relay = 0;
  new ResizeObserver(() => { cancelAnimationFrame(relay); relay = requestAnimationFrame(() => { layout(); run(); }); }).observe(hero);
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) run(); }).observe(hero);
  document.addEventListener('visibilitychange', run);
  if (fine && !reduce) {
    addEventListener('pointermove', (ev) => { tx = ev.clientX / innerWidth - 0.5; ty = ev.clientY / innerHeight - 0.5; }, { passive: true });
    document.addEventListener('pointerleave', () => { tx = 0; ty = 0; });
  }
  layout();
  run();
})();
