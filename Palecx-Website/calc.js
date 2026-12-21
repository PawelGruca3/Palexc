/* Earnings: role rate x hours a week x 52/12 weeks = a month at the listed rate (the figures on the role cards).
   The card reacts: --p (0-1) drives the slider fill, the red light behind the sum and the sheen on the chrome. */
(() => {
  const box = document.getElementById('calc');
  if (!box) return;
  const $ = (id) => document.getElementById(id);
  const roles = [...box.querySelectorAll('[data-rate]')];
  const range = $('earn-hours'), sum = $('earn-sum'), year = $('earn-year'), hEl = $('earn-h'), live = $('earn-live');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rate = 12, shown = 0, raf = 0, said = 0;
  const fmt = (n) => new Intl.NumberFormat(document.documentElement.lang || 'en', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, useGrouping: 'always' }).format(n);
  const month = () => Math.round(rate * +range.value * 52 / 12);

  function settle() {  // the final value only: screen readers hear one number, not every frame
    const h = +range.value, m = month();
    sum.textContent = fmt(m); year.textContent = fmt(m * 6);  // a semester: six months
    range.setAttribute('aria-valuetext', `${h} ${document.querySelector('[data-i18n="c_h"]').textContent} · ${fmt(m)}`);
    clearTimeout(said); said = setTimeout(() => { live.textContent = range.getAttribute('aria-valuetext'); }, 400);
  }
  function render() {
    const h = +range.value, target = month();
    hEl.textContent = h;
    box.style.setProperty('--p', ((target - 52) / (8667 - 52)).toFixed(3));  // 1 h writer .. 20 h auditor
    range.style.setProperty('--fill', ((h - 1) / 19 * 100).toFixed(1) + '%');
    cancelAnimationFrame(raf);
    if (reduce) { shown = target; settle(); return; }
    const from = shown, t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 600), e = 1 - Math.pow(1 - k, 4);  // ease-out quart
      shown = Math.round(from + (target - from) * e);
      sum.textContent = fmt(shown); year.textContent = fmt(shown * 6);
      if (k < 1) raf = requestAnimationFrame(step); else settle();
    };
    raf = requestAnimationFrame(step);
    box.classList.remove('is-shine'); void box.offsetWidth; box.classList.add('is-shine');
  }

  roles.forEach((b) => b.addEventListener('click', () => {
    rate = +b.dataset.rate;
    roles.forEach((r) => { r.classList.toggle('is-active', r === b); r.setAttribute('aria-pressed', String(r === b)); });
    box.querySelector('[data-tabs]')._rest?.();
    render();
  }));
  range.addEventListener('input', render);
  new MutationObserver(settle).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  new IntersectionObserver(([en], io) => { if (en.isIntersecting) { io.disconnect(); render(); } }, { threshold: 0.4 }).observe(box);
})();
