/* The line of dots that leads from a role to its pay, in the style of the hands on the front page.
   Put <span class="dots" aria-hidden="true"></span> anywhere; the line fills its width, so new roles need no artwork.
   It draws itself once when it comes into view. Inside a link it fills with blue, from the role to the pay,
   while the pointer (or the keyboard) is on that link; styles.css turns the pay blue as the line arrives. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PITCH = 7, FILL = 0.6, DRAW = 1.1, EDGE = 110; // dot spacing in px, seconds to fill and to draw in, soft front of the line in px
  const GREY = [74, 80, 92], BLUE = [59, 158, 250];
  const soft = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

  class Dots {
    constructor(el, order) {
      this.cv = document.createElement('canvas'); this.g = this.cv.getContext('2d'); this.el = el; el.append(this.cv);
      this.fill = 0; this.on = false; this.raf = this.before = 0;
      this.shown = reduce ? 1 : -Math.min(order, 5) * 0.08; this.seen = reduce; // rows draw in one after the other
      new ResizeObserver(() => this.fit()).observe(el);
      if (!reduce) new IntersectionObserver(([e], o) => { if (e.isIntersecting) { this.seen = true; o.disconnect(); this.run(); } }, { threshold: 1 }).observe(el);
      const link = el.closest('a'); if (!link) return;
      const set = () => { this.on = link.matches(':hover') || link.matches(':focus-visible'); if (reduce) { this.fill = +this.on; this.draw(); } else this.run(); };
      for (const n of ['pointerenter', 'pointerleave', 'focus', 'blur']) link.addEventListener(n, set);
    }
    fit() {
      const w = this.el.clientWidth, h = this.el.clientHeight, d = Math.min(devicePixelRatio || 1, 3);
      if (!w) return;
      this.w = w; this.h = h; this.d = d; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d);
      this.draw();
    }
    run() { if (!this.raf) this.raf = requestAnimationFrame((n) => this.frame(n)); }
    frame(now) {
      this.raf = 0;
      const dt = Math.min(0.05, this.before ? (now - this.before) / 1000 : 0.016); this.before = now;
      if (this.seen) this.shown = Math.min(1, this.shown + dt / DRAW);
      this.fill = Math.min(1, Math.max(0, this.fill + (this.on ? dt : -dt) / FILL));
      this.draw();
      if ((this.seen && this.shown < 1) || this.fill !== +this.on) this.run(); else this.before = 0;
    }
    draw() {
      const { g, d, w, h } = this, cols = Math.floor(w / PITCH);
      if (!cols) return;
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
      const drawn = soft(this.shown) * (w + EDGE), filled = soft(this.fill) * (w + EDGE);
      for (let c = 0; c < cols; c++) {
        const x = w - (cols - c - 0.5) * PITCH, k = (c / Math.max(1, cols - 1)) ** 1.6, a = soft((drawn - x) / EDGE), n = soft((filled - x) / EDGE);
        if (!a) continue;
        const blue = k + (1 - k) * n;
        g.fillStyle = `rgba(${GREY.map((v, i) => Math.round(v + (BLUE[i] - v) * blue))},${a.toFixed(3)})`;
        g.beginPath(); g.arc(x, h / 2, 1.3 + 0.4 * k + (0.95 - 0.4 * k) * n, 0, 7); g.fill();
      }
    }
  }
  document.querySelectorAll('.dots').forEach((el, i) => new Dots(el, i));
})();
