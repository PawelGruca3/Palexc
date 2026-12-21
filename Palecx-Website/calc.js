/* Earnings: role rate x hours a week x 52/12 weeks = the most a month can pay. Rates are the "up to" figures on the role cards. */
(() => {
  const box = document.getElementById('calc');
  if (!box) return;
  const roles = [...box.querySelectorAll('[data-rate]')];
  const range = document.getElementById('earn-hours');
  const sum = document.getElementById('earn-sum');
  const hEl = document.getElementById('earn-h');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rate = 12, shown = 0, raf = 0;
  const fmt = (n) => new Intl.NumberFormat(document.documentElement.lang || 'en', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);

  function render() {
    const h = +range.value, target = Math.round(rate * h * 52 / 12);
    hEl.textContent = h;
    range.style.setProperty('--p', ((h - 1) / 19 * 100).toFixed(1) + '%');
    cancelAnimationFrame(raf);
    if (reduce) { shown = target; sum.textContent = fmt(target); return; }
    const from = shown, t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 600), e = 1 - Math.pow(1 - k, 4);  // ease-out quart
      shown = Math.round(from + (target - from) * e);
      sum.textContent = fmt(shown);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    box.classList.remove('is-shine'); void box.offsetWidth; box.classList.add('is-shine');
  }

  roles.forEach((b) => b.addEventListener('click', () => {
    rate = +b.dataset.rate;
    roles.forEach((r) => { r.classList.toggle('is-active', r === b); r.setAttribute('aria-checked', String(r === b)); });
    box.querySelector('[data-tabs]')._rest?.();
    render();
  }));
  range.addEventListener('input', render);
  new MutationObserver(() => { sum.textContent = fmt(shown); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  // count up once, the first time the section comes into view
  new IntersectionObserver(([en], io) => { if (en.isIntersecting) { io.disconnect(); render(); } }, { threshold: 0.4 }).observe(box);
})();
