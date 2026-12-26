/* Dotted pictures for the roles: one per field, in the style of the hands on the front page.
   Put <span class="art" data-art="law" aria-hidden="true"></span> anywhere; the picture fills it.
   They fade in once, then stay still until the pointer is over them (or over the card they sit in):
   the picture moves slowly and the dots near the pointer grow. Nothing runs while no card is touched. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PITCH = 6.6, FINE = 4, GROW = 0.32, REACH = 62; // dot spacing in px, samples per dot, growth, reach of the pointer in px
  const ICE = [196, 226, 255], SKY = [122, 184, 255], BLUE = [59, 158, 250], DEEP = [30, 84, 190], NAVY = [17, 42, 108], VIOLET = [122, 108, 226];
  const css = (c, a = 1) => `rgba(${c.map(Math.round)},${a})`;
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const ramp = (g, x0, y0, x1, y1, ...stops) => { const l = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => l.addColorStop(i / (stops.length - 1), css(c))); return l; };
  const line = (g, pts, w, c) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };

  /* each picture is drawn with 1 unit = 1 dot, 0,0 in the middle; w = dots across, t = time spent moving */
  const PICTURES = {
    law(g, w, t) { // a pair of scales
      const a = 0.10 + Math.sin(t * 1.1) * 0.13, L = 12;
      g.fillStyle = ramp(g, -6, 0, 6, 0, NAVY, SKY, DEEP); g.beginPath(); g.moveTo(-3, 6.6); g.lineTo(3, 6.6); g.lineTo(6.4, 9.2); g.lineTo(-6.4, 9.2); g.fill();
      g.fillStyle = ramp(g, -1.1, 0, 1.1, 0, BLUE, ICE, DEEP); g.fillRect(-0.95, -7, 1.9, 14);
      for (const s of [-1, 1]) {
        const x = s * L * Math.cos(a), y = -6.4 + s * L * Math.sin(a);
        line(g, [[x - 4.6, y + 8], [x, y], [x + 4.6, y + 8]], 0.62, css(SKY, 0.75));
        g.fillStyle = ramp(g, x - 5.4, 0, x + 5.4, 0, SKY, BLUE, NAVY); g.beginPath(); g.ellipse(x, y + 7.8, 5.5, 3.7, 0, 0, Math.PI); g.fill();
        line(g, [[x - 5.5, y + 7.9], [x + 5.5, y + 7.9]], 0.8, css(ICE));
      }
      line(g, [[-L * Math.cos(a), -6.4 - L * Math.sin(a)], [L * Math.cos(a), -6.4 + L * Math.sin(a)]], 1.35, css(ICE));
      g.fillStyle = css(VIOLET); g.beginPath(); g.arc(0, -6.8, 1.75, 0, 7); g.fill();
    },
    medicine(g, w, t) { // a strand of DNA
      const at = (x, o) => x * 0.235 + 0.5 + t * 0.9 + o, O = 2.5, S = 7.4;
      const strand = (front) => {
        for (let x = -w / 2; x <= w / 2; x += 0.4) for (const o of [0, O]) {
          const z = Math.cos(at(x, o)); if (z > 0 !== front) continue;
          g.fillStyle = css(z > 0 ? mix(o ? VIOLET : BLUE, ICE, z * (o ? 0.45 : 0.8)) : mix(o ? VIOLET : BLUE, NAVY, 0.35 - z * 0.55));
          g.beginPath(); g.arc(x, S * Math.sin(at(x, o)), 1.15 + 0.35 * z, 0, 7); g.fill();
        }
      };
      strand(false);
      for (let x = -Math.floor(w / 6) * 3; x <= w / 2; x += 3) {
        const y1 = S * Math.sin(at(x, 0)), y2 = S * Math.sin(at(x, O)), m = (y1 + y2) / 2;
        line(g, [[x, y1], [x, m]], 0.85, css(DEEP)); line(g, [[x, m], [x, y2]], 0.85, css(mix(VIOLET, NAVY, 0.45)));
      }
      strand(true);
    },
    finance(g, w, t) { // a rising price chart
      const step = 5, n = Math.floor((w - 8) / step / 2) * 2 + 1;
      for (let i = 0; i < n; i++) {
        const x = (i - (n - 1) / 2) * step, up = i % 4 !== 2, k = i / (n - 1);
        const c = 4 - 8 * k + Math.sin(i * 1.75) * 1.1 + Math.sin(t * 1.3 + i * 0.8) * 0.9, h = 2 + 1.1 * Math.abs(Math.sin(i * 2.3 + 1)) + k * 0.5;
        line(g, [[x, c - h - 1.5], [x, c + h + 1.4]], 0.8, css(up ? SKY : VIOLET, 0.8));
        g.fillStyle = up ? ramp(g, 0, c - h, 0, c + h, mix(SKY, ICE, k), BLUE, DEEP) : ramp(g, 0, c - h, 0, c + h, VIOLET, mix(VIOLET, NAVY, 0.6));
        g.fillRect(x - 1.5, c - h, 3, h * 2);
      }
    },
    cybersecurity(g, w, t) { // a shield, with signals going out from it
      const shield = (s) => {
        g.beginPath(); g.moveTo(0, -9.2 * s); g.bezierCurveTo(2.6 * s, -7.4 * s, 5.2 * s, -6.7 * s, 7.8 * s, -6.6 * s);
        g.bezierCurveTo(8.2 * s, 1.2 * s, 5.4 * s, 6.6 * s, 0, 9.2 * s); g.bezierCurveTo(-5.4 * s, 6.6 * s, -8.2 * s, 1.2 * s, -7.8 * s, -6.6 * s);
        g.bezierCurveTo(-5.2 * s, -6.7 * s, -2.6 * s, -7.4 * s, 0, -9.2 * s); g.closePath();
      };
      const far = Math.max(1.6, w / 2 / 7.8 - 1.2);
      for (let i = 0; i < 5; i++) {
        const k = ((i + 0.35 + t * 0.35) % 5) / 5, s = 1.32 + k * far;
        shield(s); g.lineWidth = 0.95; g.strokeStyle = css(mix(BLUE, VIOLET, k), 0.85 * (1 - k) ** 1.3 * Math.min(1, k * 7)); g.stroke();
      }
      shield(1); g.fillStyle = ramp(g, 0, -9, 0, 9, SKY, BLUE, DEEP); g.fill();
      g.save(); shield(1); g.clip(); g.fillStyle = css(NAVY, 0.5); g.fillRect(0, -10, 10, 20); g.restore();
      shield(0.95); g.lineWidth = 0.9; g.strokeStyle = css(ICE); g.stroke();
      line(g, [[-3.4, 0], [-0.9, 2.7], [3.7, -3]], 1.7, css([255, 255, 255]));
    },
    product(g, w, t) { // an app window being tried out
      const W = Math.min(w - 12, 54), x = -W / 2, y = -8.4, H = 16.8, bx = W / 2 - 9, by = 1.6;
      g.beginPath(); g.roundRect(x, y, W, H, 1.8); g.fillStyle = ramp(g, x, y, -x, -y, [19, 34, 72], [13, 21, 44]); g.fill();
      g.lineWidth = 0.8; g.strokeStyle = css(BLUE, 0.9); g.stroke();
      line(g, [[x, y + 3.6], [-x, y + 3.6]], 0.6, css(BLUE, 0.7));
      [VIOLET, SKY, ICE].forEach((c, i) => { g.fillStyle = css(c); g.beginPath(); g.arc(x + 2.6 + i * 2.4, y + 1.9, 0.72, 0, 7); g.fill(); });
      const pw = Math.round(W * 0.36), px = x + 3, py = y + 6; // picture on the left
      g.fillStyle = ramp(g, px, py, px + pw, py + 8.5, SKY, BLUE, DEEP); g.fillRect(px, py, pw, 8.4);
      g.fillStyle = css(NAVY, 0.75); g.beginPath(); g.moveTo(px, py + 8.4); g.lineTo(px + pw * 0.34, py + 3.4); g.lineTo(px + pw * 0.55, py + 6); g.lineTo(px + pw * 0.74, py + 4.4); g.lineTo(px + pw, py + 8.4); g.fill();
      const lx = px + pw + 2.6; // lines of text and a button
      line(g, [[lx, py - 0.1], [-x - 3.4, py - 0.1]], 1, css(SKY)); 
      const mx = bx + Math.sin(t * 0.9) * -8, my = by + (Math.cos(t * 0.9) - 1) * 2, on = Math.max(0, 1 - Math.hypot(mx - bx, my - by) / 5);
      g.beginPath(); g.roundRect(bx - 5.4, by - 1.7, 11, 3.6, 1.6); g.fillStyle = css(mix(mix(VIOLET, NAVY, 0.35), VIOLET, on)); g.fill();
      const p = [[0, 0], [0, 7], [1.7, 5.4], [2.9, 8], [4.3, 7.4], [3.1, 4.9], [5.3, 4.8]].map(([a, b]) => [mx + a, my + b - 0.6]);
      g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.lineWidth = 1.5; g.lineJoin = 'round'; g.strokeStyle = '#05070d'; g.stroke(); g.fillStyle = '#fff'; g.fill();
    },
  };

  const pad = document.createElement('canvas'), pen = pad.getContext('2d', { willReadFrequently: true });
  const soft = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  class Art {
    constructor(el) {
      this.el = el; this.paint = PICTURES[el.dataset.art];
      this.cv = document.createElement('canvas'); this.g = this.cv.getContext('2d'); el.append(this.cv);
      this.t = 0; this.live = 0; this.enter = reduce ? 1 : 0; this.over = false; this.seen = reduce; this.raf = 0; this.before = 0;
      this.p = { x: 0, y: 0, tx: 0, ty: 0 };
      new ResizeObserver(() => this.fit()).observe(el);
      if (reduce) return;
      new IntersectionObserver(([e], o) => { if (e.isIntersecting) { this.seen = true; o.disconnect(); this.run(); } }, { threshold: 0.35 }).observe(el);
      const zone = el.closest('a, .rp__head') || el;
      const at = (e) => { if (e.pointerType === 'touch') return; const r = this.cv.getBoundingClientRect(); this.p.tx = e.clientX - r.left; this.p.ty = e.clientY - r.top; if (!this.over && this.live < 0.02) { this.p.x = this.p.tx; this.p.y = this.p.ty; } this.over = true; this.run(); };
      zone.addEventListener('pointerenter', at); zone.addEventListener('pointermove', at, { passive: true });
      zone.addEventListener('pointerleave', () => { this.over = false; this.run(); });
      zone.addEventListener('focus', () => { this.focus = zone.matches(':focus-visible'); this.run(); }); zone.addEventListener('blur', () => { this.focus = false; });
    }
    fit() {
      const w = this.el.clientWidth, h = this.el.clientHeight, d = Math.min(devicePixelRatio || 1, 3);
      if (!w || !h) return;
      this.w = w; this.h = h; this.d = d; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d);
      const odd = (n) => Math.ceil(n) | 1; // an odd number, so there is a dot exactly in the middle
      this.cols = odd(w / PITCH); this.rows = odd(h / PITCH); this.near = new Float32Array(this.cols * this.rows);
      this.draw(0);
    }
    run() { if (!this.raf) this.raf = requestAnimationFrame((n) => this.frame(n)); }
    frame(now) {
      this.raf = 0;
      const dt = Math.min(0.05, this.before ? (now - this.before) / 1000 : 0.016); this.before = now;
      if (this.seen) this.enter = Math.min(1, this.enter + dt / 1.5);
      const on = this.over || this.focus;
      this.live += ((on ? 1 : 0) - this.live) * (1 - Math.exp(-dt * (on ? 4 : 2.6)));
      this.t += dt * this.live;
      const f = 1 - Math.exp(-dt * 15); this.p.x += (this.p.tx - this.p.x) * f; this.p.y += (this.p.ty - this.p.y) * f;
      const busy = this.draw(dt);
      if (on || busy || this.live > 0.004 || (this.seen && this.enter < 1)) this.run(); else this.before = 0;
    }
    draw(dt) {
      const { cols, rows, g, d, near, p } = this; if (!cols) return false;
      const S = FINE, W = cols * S, H = rows * S;
      if (pad.width < W || pad.height < H) { pad.width = Math.max(pad.width, W); pad.height = Math.max(pad.height, H); }
      pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, pad.width, pad.height);
      const k = S; // the pictures are about 19 dots tall
      pen.setTransform(k, 0, 0, k, W / 2, H / 2); pen.lineCap = 'round'; pen.lineJoin = 'round';
      pen.save(); this.paint(pen, W / k, this.t); pen.restore();
      const px = pen.getImageData(0, 0, W, H).data;
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.w, this.h);
      const x0 = (this.w - (cols - 1) * PITCH) / 2, y0 = (this.h - (rows - 1) * PITCH) / 2, up = 1 - Math.exp(-dt * 11), down = 1 - Math.exp(-dt * 3.6);
      let most = 0;
      for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
        let R = 0, G = 0, B = 0, A = 0;
        for (let v = 0; v < S; v++) for (let u = 0; u < S; u++) { const q = ((r * S + v) * W + c * S + u) * 4, a = px[q + 3]; R += px[q] * a; G += px[q + 1] * a; B += px[q + 2] * a; A += a; }
        const x = x0 + c * PITCH, y = y0 + r * PITCH;
        if (dt) {
          let goal = 0;
          if (this.over) { const dx = x - p.x, dy = y - p.y, z = 1 - (dx * dx + dy * dy) / (REACH * REACH); if (z > 0) goal = z * z * (3 - 2 * z); }
          const n = near[i], m = n + (goal - n) * (goal > n ? up : down); near[i] = m < 0.002 && !goal ? 0 : m; if (near[i] > most) most = near[i];
        }
        const n = near[i], side = soft(0, 0.2, (c + 0.5) / cols) * soft(0, 0.2, 1 - (c + 0.5) / cols), foot = soft(0, 0.34, 1 - (r + 0.5) / rows);
        // the picture comes in dot by dot from the left
        const e = this.enter >= 1 ? 1 : soft(0, 0.45, this.enter * 1.45 - (c / cols) * 0.75 - ((c * 7 + r * 13) % 11) / 11 * 0.25);
        const cover = A / (255 * S * S), pic = Math.min(1, cover * 1.25) * e * (0.25 + 0.75 * side);
        const base = 0.34 + 0.66 * side * foot, field = [30, 37, 52].map((v, j) => 12 + (v - 12) * base + n * [14, 44, 84][j]);
        const lit = A ? [R / A, G / A, B / A] : field, gain = 1 + 0.12 * n;
        const col = field.map((v, j) => Math.min(255, (v + (lit[j] - v) * pic) * gain));
        g.fillStyle = css(col);
        g.beginPath(); g.arc(x, y, PITCH * (0.24 + 0.19 * Math.sqrt(pic)) * (1 + GROW * n), 0, 7); g.fill();
      }
      return most > 0;
    }
  }
  document.querySelectorAll('.art').forEach((el) => { if (PICTURES[el.dataset.art]) new Art(el); });
})();
