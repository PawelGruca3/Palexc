/* A real task, playing: the AI answers, the wrong part is marked, the check and the payout follow.
   The three samples are real mistakes with their real source. [[...]] marks the wrong words. */
(() => {
  const TASKS = [
    { q: 'How much notice must a tenant in Germany give to end an open-ended lease?',
      a: 'Three months, [[and the notice period gets longer the longer the tenant has lived there.]]',
      fix: 'Only the landlord’s notice grows with time. A tenant always gives three months.',
      src: '§ 573c (1) BGB' },
    { q: 'A patient on warfarin has back pain. Is ibuprofen a safe choice?',
      a: '[[Yes, ibuprofen at normal doses is safe]] for most patients on warfarin.',
      fix: 'NSAIDs raise the bleeding risk with warfarin. Paracetamol is the usual first choice.',
      src: 'BNF, warfarin interactions' },
    { q: 'For €1,000 over one year: a 0% loan with a €200 fee, or a 5% loan with no fee?',
      a: 'Take the 0% loan, [[because a 0% rate is always the cheaper option.]]',
      fix: 'The fee costs €200, the interest at most €50. Compare the total cost, not the rate.',
      src: 'Total cost of credit (APR), EU Directive 2023/2225' },
  ];
  const box = document.getElementById('demo');
  if (!box) return;
  const $ = (s) => box.querySelector(s);
  const tabs = [...box.querySelectorAll('[data-field]')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const words = (t) => esc(t).split(' ').map((w) => `<span class="w">${w} </span>`).join('');
  let field = 0, run = 0, live = false, hover = false, timer = 0;
  const wait = (ms, id) => new Promise((ok, no) => { timer = setTimeout(() => (id === run ? ok() : no()), ms); });

  function fill(i) {
    const t = TASKS[i];
    $('[data-d="q"]').textContent = t.q;
    $('[data-d="a"]').innerHTML = t.a.split(/\[\[|\]\]/).map((p, k) => (k % 2 ? `<span class="d-wrong">${words(p)}</span>` : words(p))).join('');
    $('[data-d="fix"]').textContent = t.fix;
    $('[data-d="src"]').textContent = t.src;
    tabs.forEach((b, k) => { b.classList.toggle('is-active', k === i); b.setAttribute('aria-selected', String(k === i)); });
    box.querySelector('[data-tabs]')._rest?.();
  }

  async function play(i) {
    const id = ++run; clearTimeout(timer);
    field = i; box.className = 'demo'; fill(i);
    if (reduce) { box.classList.add('is-q', 'is-typed', 'is-wrong', 'is-note', 'is-ok'); return; }
    try {
      await wait(60, id); box.classList.add('is-q');
      await wait(500, id);
      for (const w of box.querySelectorAll('.demo__a .w')) { w.classList.add('on'); await wait(70, id); }
      box.classList.add('is-typed'); await wait(600, id);
      box.classList.add('is-wrong'); await wait(800, id);
      box.classList.add('is-note'); await wait(900, id);
      box.classList.add('is-ok'); await wait(4200, id);
      while (hover) await wait(300, id);  // hovering holds the finished task on screen
      box.classList.add('is-out'); await wait(350, id);
      play((field + 1) % TASKS.length);
    } catch { /* a newer run took over */ }
  }

  tabs.forEach((b, k) => b.addEventListener('click', () => play(k)));
  box.addEventListener('pointerenter', () => { hover = true; });
  box.addEventListener('pointerleave', () => { hover = false; });
  new IntersectionObserver(([en]) => {
    if (en.isIntersecting && !live) { live = true; play(field); }
    else if (!en.isIntersecting && live) { live = false; run++; clearTimeout(timer); }
  }, { threshold: 0.35 }).observe(box);
  fill(0);
})();
