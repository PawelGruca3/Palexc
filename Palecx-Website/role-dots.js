/* The line of dots that leads from a role to its pay, in the style of the hands on the front page.
   Put <span class="dots" aria-hidden="true"></span> anywhere; the line fills its width, so new roles need no artwork.
   It rests as one thin line. Near the pointer it swells into a small wave and settles again.
   One wave runs along it when it first comes into view. Nothing runs while it rests. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PITCH = 7, ROWS = 7, REACH = 150, WAVE = 1.9; // dot spacing and reach of the pointer in px, height of the wave in dots
  const GREY = [74, 80, 92], BLUE = [59, 158, 250], ICE = [196, 226, 255];
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const soft = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

  class Dots {
    constructor(el, order) {
      this.el = el; this.cv = document.createElement('canvas'); this.g = this.cv.getContext('2d'); el.append(this.cv);
      this.t = order * 0.9; this.x = this.tx = 0; this.over = this.focus = false; this.raf = this.before = 0;
      this.intro = reduce ? 1 : -Math.min(order, 5) * 0.09; this.seen = false; // the first wave, 0 to 1; rows start one after the other
      new ResizeObserver(() => this.fit()).observe(el);
      if (reduce) return;
      new IntersectionObserver(([e], o) => { if (e.isIntersecting) { this.seen = true; o.disconnect(); this.run(); } }, { threshold: 1 }).observe(el);
      const zone = el.closest('a, .rp__head') || el;
      const at = (e) => { if (e.pointerType === 'touch') return; this.tx = e.clientX - this.cv.getBoundingClientRect().left; if (!this.over) this.x = this.tx; this.over = true; this.run(); };
      zone.addEventListener('pointerenter', at); zone.addEventListener('pointermove', at, { passive: true });
      zone.addEventListener('pointerleave', () => { this.over = false; });
      zone.addEventListener('focus', () => { if (zone.matches(':focus-visible')) { this.focus = true; this.run(); } });
      zone.addEventListener('blur', () => { this.focus = false; });
    }
    fit() {
      const w = this.el.clientWidth, d = Math.min(devicePixelRatio || 1, 3), h = PITCH * ROWS;
      if (!w) return;
      this.w = w; this.d = d; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d);
      this.cols = Math.floor(w / PITCH); this.near = new Float32Array(this.cols);
      this.draw(0);
    }
    run() { if (!this.raf) this.raf = requestAnimationFrame((n) => this.frame(n)); }
    frame(now) {
      this.raf = 0;
      const dt = Math.min(0.05, this.before ? (now - this.before) / 1000 : 0.016); this.before = now;
      if (this.seen && this.intro < 1) this.intro = Math.min(1, this.intro + dt / 1.7);
      this.t += dt; this.x += (this.tx - this.x) * (1 - Math.exp(-dt * 13));
      const busy = this.draw(dt);
      if (this.over || this.focus || busy || (this.seen && this.intro < 1)) this.run(); else this.before = 0;
    }
    draw(dt) {
      const { cols, g, d, near, w } = this; if (!cols) return false;
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, PITCH * ROWS);
      const x0 = w - (cols - 0.5) * PITCH, up = 1 - Math.exp(-dt * 8), down = 1 - Math.exp(-dt * 2.8);
      const run = this.intro > 0 && this.intro < 1 ? -REACH + soft(this.intro) * (w + 2 * REACH) : null;
      let most = 0;
      for (let c = 0; c < cols; c++) {
        const x = x0 + c * PITCH, k = c / Math.max(1, cols - 1), ends = soft(x / 40) * soft((w - x) / 40);
        const bump = (at, s) => { const q = 1 - ((x - at) / REACH) ** 2; return q > 0 ? q * q * s : 0; };
        const goal = ends * Math.max(this.over ? bump(this.x, 1) : 0, run === null ? 0 : bump(run, 0.8), this.focus ? 0.6 : 0);
        if (dt) { const n = near[c], m = n + (goal - n) * (goal > n ? up : down); near[c] = m < 0.003 && !goal ? 0 : m; }
        const n = near[c]; if (n > most) most = n;
        const mid = Math.sin(x * 0.052 - this.t * 2.6) * WAVE * n, wide = 0.42 + 0.95 * n; // where the line runs here, and how thick it is
        const shown = this.seen || reduce || this.intro === 1 ? (run === null ? 1 : soft((run + REACH * 0.4 - x) / 90)) : 0;
        const col = mix(mix(GREY, BLUE, k ** 1.6), mix(BLUE, ICE, 0.25 + 0.35 * k), Math.min(1, n * 1.1));
        for (let r = 0; r < ROWS; r++) {
          const q = (r - (ROWS - 1) / 2 - mid) / wide, lit = Math.exp(-q * q);
          if (lit < 0.06) continue;
          g.fillStyle = `rgba(${col.map(Math.round)},${((0.25 + 0.75 * lit) * soft(x / 30 + 0.25) * shown).toFixed(3)})`;
          g.beginPath(); g.arc(x, (r + 0.5) * PITCH, (1.25 + 0.55 * k + 1.15 * n) * (0.35 + 0.65 * lit), 0, 7); g.fill();
        }
      }
      return most > 0;
    }
  }
  document.querySelectorAll('.dots').forEach((el, i) => new Dots(el, i));
})();
