/* Front page: the two dotted hands. They reach in from the sides, then drift very slightly and lean toward the pointer.
   The dots come from hands-data.js (see tools/hands). The space between the fingertips is .hero__object: it is
   sized and placed here, and cube.js draws the glass cube in it. */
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

  /* five bytes per dot: column, row, red, green, blue */
  const hands = {};
  for (const [name, h] of Object.entries(data)) {
    const raw = atob(h.dots), dots = [];
    let cols = 0, rows = 0;
    for (let i = 0; i < raw.length; i += 5) {
      const d = [0, 1, 2, 3, 4].map((k) => raw.charCodeAt(i + k));
      cols = Math.max(cols, d[0] + 1); rows = Math.max(rows, d[1] + 1);
      dots.push(d);
    }
    hands[name] = { ...h, dots, cols, rows };
  }

  /* each hand is drawn once into its own canvas; every frame only moves the two pictures */
  function sprite(h, pitch, dpr) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(h.cols * pitch * dpr); c.height = Math.ceil(h.rows * pitch * dpr);
    const x = c.getContext('2d');
    x.scale(dpr, dpr);
    for (const [col, row, r, g, b] of h.dots) {
      x.fillStyle = `rgb(${r},${g},${b})`;
      x.beginPath();
      x.arc((col + 0.5) * pitch, (row + 0.5) * pitch, pitch * 0.49, 0, Math.PI * 2);
      x.fill();
    }
    return c;
  }

  let W = 0, H = 0, dpr = 1, pieces = [], narrow = false;
  /* The hands are drawn for a page 723 units wide (see tools/hands/make.py): the robot belongs to the left edge,
     the human to the right edge. Fingertips, in those units: */
  const PAGE = 723, ROBOT = [262, 283], HUMAN = [470, 319];
  function layout() {
    W = hero.clientWidth; H = hero.clientHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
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
      const p = d.pitch * k;
      return { img: sprite(d, p, dpr), x: x0 + d.x * k - p / 2, y: y0 + d.y * k - p / 2, w: d.cols * p, h: d.rows * p, side };
    };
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
