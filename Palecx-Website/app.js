const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];

// TODO: replace with the real PALECX inbox before publishing.
const CONTACT_EMAIL = 'hello@palecx.example';
$('#mail-text').textContent = CONTACT_EMAIL;
$('#year').textContent = new Date().getFullYear();

/* ---------- 3D title (optional: page works without WebGL) ---------- */
import('./hero3d.js').catch((err) => { console.warn('3D title unavailable', err); document.body.classList.add('no-webgl'); });

/* ---------- Theme toggle with squash ---------- */
const themeBtn = $('#theme');
const thumb = $('.toggle__thumb');
function setTheme(mode, animate) {
  root.dataset.theme = mode;
  themeBtn.setAttribute('aria-checked', String(mode === 'dark'));
  themeBtn.setAttribute('aria-label', mode === 'dark' ? 'Dark mode' : 'Light mode');
  $('meta[name="theme-color"]').content = mode === 'dark' ? '#0a0b0d' : '#e4e8ec';
  if (animate && !reduce) {
    thumb.classList.remove('is-squash'); void thumb.offsetWidth; thumb.classList.add('is-squash');
  }
  try { localStorage.setItem('palecx-theme', mode); } catch {}
  dispatchEvent(new Event('themechange'));
}
let saved = null; try { saved = localStorage.getItem('palecx-theme'); } catch {}
setTheme(saved === 'light' ? 'light' : 'dark', false);
themeBtn.addEventListener('click', () => setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark', true));

/* ---------- Magnetic buttons: the button leans, the label leads ---------- */
const mags = $$('.btn, [data-magnetic]');
mags.forEach((el) => {
  if (!$('.mag__in', el)) {
    const w = document.createElement('span'); w.className = 'mag__in';
    while (el.firstChild) w.appendChild(el.firstChild);
    el.appendChild(w);
  }
});
if (fine && !reduce) {
  let raf = 0, ev = null;
  const update = () => {
    raf = 0;
    for (const el of mags) {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const dx = ev.clientX - cx, dy = ev.clientY - cy;
      const reach = Math.max(r.width, r.height) / 2 + 56;
      const dist = Math.hypot(dx, dy);
      if (dist < reach) {
        const pull = 1 - dist / reach * 0.35;
        el.classList.add('is-magnet');
        el.style.setProperty('--mx', (dx * 0.22 * pull).toFixed(1) + 'px');
        el.style.setProperty('--my', (dy * 0.3 * pull).toFixed(1) + 'px');
        const l = $('.mag__in', el);
        l.style.setProperty('--lx', (dx * 0.14).toFixed(1) + 'px');
        l.style.setProperty('--ly', (dy * 0.2).toFixed(1) + 'px');
      } else if (el.classList.contains('is-magnet')) {
        el.classList.remove('is-magnet');
        el.style.removeProperty('--mx'); el.style.removeProperty('--my');
        const l = $('.mag__in', el); l.style.removeProperty('--lx'); l.style.removeProperty('--ly');
      }
    }
  };
  addEventListener('pointermove', (e) => { ev = e; if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
  document.addEventListener('pointerleave', () => { ev = { clientX: -9999, clientY: -9999 }; update(); });
}

/* ---------- Tab pill glide ---------- */
function glide(container) {
  const g = $('.tabs__glide', container);
  const tabs = $$('.tab', container);
  const active = () => tabs.find((t) => t.classList.contains('is-active'));
  const to = (t) => {
    if (!t) { container.style.setProperty('--go', 0); return; }
    container.style.setProperty('--gx', t.offsetLeft + 'px');
    container.style.setProperty('--gw', t.offsetWidth + 'px');
    container.style.setProperty('--go', 1);
  };
  tabs.forEach((t) => {
    t.addEventListener('pointerenter', () => to(t));
    t.addEventListener('focus', () => to(t));
  });
  container.addEventListener('pointerleave', () => to(active()));
  container.addEventListener('focusout', () => to(active()));
  container._rest = () => to(active());
  addEventListener('resize', container._rest);
  document.fonts?.ready.then(container._rest);
  container._rest();
}
$$('[data-tabs]').forEach(glide);

/* ---------- Mobile menu ---------- */
const menu = $('#menu'), menuBtn = $('.menu-btn');
menuBtn.addEventListener('click', () => {
  const open = menu.classList.toggle('is-open');
  menuBtn.setAttribute('aria-expanded', String(open));
});
menu.addEventListener('click', (e) => { if (e.target.closest('a')) { menu.classList.remove('is-open'); menuBtn.setAttribute('aria-expanded', 'false'); } });

/* ---------- Scroll spy for the nav tabs ---------- */
const spyMap = { how: 'how', roles: 'roles', verify: 'roles', languages: 'roles', reviews: 'reviews', team: 'reviews', faq: 'faq', contact: 'contact' };
const spyTabs = $$('[data-spy]');
const sections = Object.keys(spyMap).map((id) => document.getElementById(id));
let spyRaf = 0;
function spy() {
  spyRaf = 0;
  const line = innerHeight * 0.4;
  let cur = null;
  for (const s of sections) if (s.getBoundingClientRect().top <= line) cur = s.id;
  const key = cur && spyMap[cur];
  spyTabs.forEach((t) => t.classList.toggle('is-active', t.dataset.spy === key));
  menu._rest?.();
}
addEventListener('scroll', () => { if (!spyRaf) spyRaf = requestAnimationFrame(spy); }, { passive: true });
spy();

/* ---------- Search expand ---------- */
const search = $('#search'), sBtn = $('.search__btn'), sField = $('#search-field'), sList = $('#search-results');
const INDEX = [
  ['How it works', '#how', 'process steps blind review expert certify'],
  ['Roles & pay', '#roles', 'pay earn money roles income'],
  ['Question writer', '#roles', 'student writer draft'],
  ['Peer reviewer', '#roles', 'student review blind'],
  ['Expert auditor', '#roles', 'lawyer doctor finance expert hourly'],
  ['Verification', '#verify', 'verify identity id university email phone'],
  ['Languages', '#languages', 'german french italian polish native translated'],
  ['Reviews', '#reviews', 'testimonials quotes'],
  ['Who we are', '#team', 'team code university berlin founders'],
  ['FAQ', '#faq', 'questions help'],
  ['Apply to work', '#contact', 'apply join work student'],
  ['Test your AI', '#contact', 'company test evaluate ai product'],
];
let sel = -1, shown = [];
function openSearch() { search.classList.add('is-open'); $('#nav').classList.add('search-open'); sBtn.setAttribute('aria-expanded', 'true'); sField.tabIndex = 0; setTimeout(() => sField.focus(), 120); }
function closeSearch() { search.classList.remove('is-open'); $('#nav').classList.remove('search-open'); sBtn.setAttribute('aria-expanded', 'false'); sField.tabIndex = -1; sField.value = ''; sList.hidden = true; sel = -1; }
function go(i) {
  const hit = shown[i]; if (!hit) return;
  closeSearch();
  document.querySelector(hit[1])?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
}
function renderResults() {
  const q = sField.value.trim().toLowerCase();
  shown = q ? INDEX.filter(([l, , k]) => (l + ' ' + k).toLowerCase().includes(q)).slice(0, 5) : [];
  sList.innerHTML = '';
  shown.forEach(([l], i) => {
    const li = document.createElement('li'); li.role = 'option'; li.textContent = l;
    li.addEventListener('pointerdown', (e) => { e.preventDefault(); go(i); });
    sList.appendChild(li);
  });
  sel = shown.length ? 0 : -1;
  [...sList.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === sel)));
  sList.hidden = !shown.length;
}
sBtn.addEventListener('click', () => (search.classList.contains('is-open') ? closeSearch() : openSearch()));
sField.addEventListener('input', renderResults);
sField.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeSearch(); sBtn.focus(); }
  else if (e.key === 'Enter') { e.preventDefault(); go(Math.max(sel, 0)); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault(); if (!shown.length) return;
    sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length;
    [...sList.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === sel)));
  }
});
document.addEventListener('pointerdown', (e) => { if (!search.contains(e.target) && search.classList.contains('is-open')) closeSearch(); });

/* ---------- How it works: example swap ---------- */
const EX = {
  law: {
    role: 'Lawyer',
    q: 'Q. A mother on parental leave is dismissed because the whole plant closes. Is normal notice enough?',
    a: 'A. No. The state authority must approve first (§ 18 BEEG).',
    b: 'B. Yes. A plant closure allows normal notice.',
    e: 'Confirmed. Ordinary dismissal needs prior approval from the state authority.',
  },
  medicine: {
    role: 'Physician',
    q: 'Q. 72 years old, 58 kg, creatinine 1.6 mg/dL, on apixaban 5 mg twice daily for AF. Adjust the dose?',
    a: 'A. Yes. Reduce to 2.5 mg twice daily: two of three criteria are met.',
    b: 'B. No. Under 80, so keep 5 mg.',
    e: 'Confirmed. Weight ≤ 60 kg and creatinine ≥ 1.5 mg/dL meet two of the three criteria.',
  },
  finance: {
    role: 'Accountant',
    q: 'Q. A lessee gives up 40% of its leased floor space mid-term. How is that accounted for under IFRS 16?',
    a: 'A. Partial termination. Reduce asset and liability proportionally; book the difference in profit or loss.',
    b: 'B. Remeasure the liability only. Adjust the asset by the same amount.',
    e: 'Confirmed. Proportional reduction, difference to P&L, then remeasure the remainder.',
  },
};
const flow = $('#flow');
$$('#ex-tabs .tab').forEach((t) => t.addEventListener('click', () => {
  const tabs = $$('#ex-tabs .tab');
  tabs.forEach((x) => { const on = x === t; x.classList.toggle('is-active', on); x.setAttribute('aria-selected', String(on)); });
  $('#ex-tabs')._rest();
  const d = EX[t.dataset.ex];
  flow.classList.add('is-swap');
  setTimeout(() => {
    $$('[data-f]', flow).forEach((n) => { n.textContent = d[n.dataset.f]; });
    flow.classList.remove('is-swap');
  }, reduce ? 0 : 220);
}));

/* ---------- Verification: play when in view ---------- */
const verify = $('#verify');
new IntersectionObserver(([en], o) => { if (en.isIntersecting) { verify.classList.add('in'); o.disconnect(); } }, { threshold: 0.35 }).observe(verify);

/* ---------- Hero figure parallax ---------- */
const fig = $('.hero__figure');
if (fine && !reduce) {
  addEventListener('pointermove', (e) => {
    const x = (e.clientX / innerWidth - 0.5) * -18, y = (e.clientY / innerHeight - 0.5) * -10;
    fig.style.setProperty('--px', x.toFixed(1) + 'px'); fig.style.setProperty('--py', y.toFixed(1) + 'px');
  }, { passive: true });
}

/* ---------- Contact form ---------- */
const form = $('#contact-form'), note = $('#form-note');
let role = 'work';
const orgLabel = $('#org-label'), msgWrap = $('#msg-wrap');
function setRole(r) {
  role = r;
  $$('#role-tabs .tab').forEach((t) => { const on = t.dataset.roleTab === r; t.classList.toggle('is-active', on); t.setAttribute('aria-selected', String(on)); });
  $('#role-tabs')._rest();
  orgLabel.textContent = r === 'work' ? 'Field of study or profession' : 'Company and product';
  msgWrap.hidden = r === 'work';
}
$$('#role-tabs .tab').forEach((t) => t.addEventListener('click', () => setRole(t.dataset.roleTab)));
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-role]');
  if (a) setRole(a.dataset.role);
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
  let ok = true;
  for (const f of $$('[required]', form)) {
    const bad = !f.value.trim() || (f.type === 'email' && !f.checkValidity());
    f.setAttribute('aria-invalid', String(bad));
    if (bad) ok = false;
  }
  if (!ok) { note.textContent = 'Please fill in the marked fields.'; $('[aria-invalid="true"]', form).focus(); return; }
  const d = Object.fromEntries(new FormData(form));
  const subject = role === 'work' ? 'PALECX application' : 'PALECX: test our AI';
  const body = `${d.message ? d.message + '\n\n' : ''}${d.org}\n— ${d.name} (${d.email})`;
  location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  note.textContent = 'Opening your email app. If nothing happens, write to ' + CONTACT_EMAIL + '.';
});
