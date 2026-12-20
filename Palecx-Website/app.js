const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];

// TODO: replace with the real PALECX inbox before publishing.
const CONTACT_EMAIL = 'hello@palecx.example';
$('#year').textContent = new Date().getFullYear();

/* ---------- 3D title: if it cannot start, an HTML title takes its place ---------- */
const body = document.body;
const titleTimer = setTimeout(() => body.classList.add('no-webgl'), 5000);
addEventListener('palecx:title-ready', () => { clearTimeout(titleTimer); body.classList.remove('no-webgl'); });
addEventListener('palecx:title-failed', () => { clearTimeout(titleTimer); body.classList.add('no-webgl'); });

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
      const reach = Math.max(r.width, r.height) / 2 + 24;
      const dist = Math.hypot(dx, dy);
      if (dist < reach) {
        const cl = (v, m) => Math.max(-m, Math.min(m, v));
        el.classList.add('is-magnet');
        el.style.setProperty('--mx', cl(dx * 0.06, 3).toFixed(1) + 'px');
        el.style.setProperty('--my', cl(dy * 0.08, 3).toFixed(1) + 'px');
        const l = $('.mag__in', el);
        l.style.setProperty('--lx', cl(dx * 0.1, 5).toFixed(1) + 'px');
        l.style.setProperty('--ly', cl(dy * 0.12, 4).toFixed(1) + 'px');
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
const spyMap = { roles: 'roles', verify: 'roles', companies: 'companies', team: 'team', faq: 'faq', contact: 'contact' };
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

/* ---------- Verification: the phone turns from its back to its front, then the app runs ---------- */
const verify = $('#verify');
const phone = $('.phone', verify);
const phone3d = $('.phone3d', verify);
const pump = $('.phone-pump', verify);
const shock = $('.phone__shock', verify);
const tilt = $('.phone-tilt', verify);
const steps = $$('.p-step', verify);
const ringNum = $('.ring__n', verify);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let timers = [], raf = 0, pctNow = 0;
const at = (ms, fn) => timers.push(setTimeout(fn, ms));

const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
const easeOutBack = (t, c = 1.25) => 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
function pose(a, x, s, y) {
  phone3d.style.setProperty('--a', a.toFixed(2));
  phone3d.style.transform = `translateY(${y.toFixed(1)}px) rotateY(${a.toFixed(2)}deg) rotateX(${x.toFixed(2)}deg) scale(${s.toFixed(4)})`;
}
// the reveal: back of the phone -> spin -> lands on its front with a soft overshoot
function spinIn(ms) {
  cancelAnimationFrame(raf);
  const t0 = performance.now();
  const frame = now => {
    const t = Math.min(1, (now - t0) / ms);
    const e = easeOutBack(t), c = easeOutCubic(t);
    pose(-172 * (1 - e), 12 * (1 - c), .88 + .12 * c, 50 * (1 - c));
    if (t < 1) raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
}

// a little shock, as if the phone buzzed in the hand
function shockPhone(strength = .3) {
  if (reduced) return;
  const k = strength;
  pump.animate([
    { transform: 'scale(1) rotate(0)' },
    { transform: `scale(${1 + .05 * k}) rotate(${-.7 * k}deg) translateY(${-4 * k}px)`, offset: .2 },
    { transform: `scale(${1 - .014 * k}) rotate(${.6 * k}deg)`, offset: .4 },
    { transform: `scale(${1 + .02 * k}) rotate(${-.3 * k}deg)`, offset: .58 },
    { transform: `scale(${1 - .005 * k}) rotate(${.1 * k}deg)`, offset: .78 },
    { transform: 'scale(1) rotate(0)' }
  ], { duration: 620, easing: 'cubic-bezier(.3,.7,.3,1)' });
  shock.animate([
    { opacity: .3, transform: 'scale(1)' },
    { opacity: 0, transform: `scale(${1 + .28 * k})` }
  ], { duration: 760, easing: 'ease-out' });
}

function setPct(p) {
  phone.style.setProperty('--pct', p);
  const from = pctNow, t0 = performance.now(), ms = reduced ? 1 : 900;
  const tick = now => {
    const t = Math.min(1, (now - t0) / ms);
    pctNow = Math.round(from + (p - from) * easeOutCubic(t));
    ringNum.textContent = pctNow + '%';
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function playVerify() {
  timers.forEach(clearTimeout); timers = [];
  verify.classList.add('in', 'is-live');
  const t = reduced ? 0 : 1;
  if (reduced) pose(0, 0, 1, 0); else spinIn(2100);
  at(1500 * t, () => phone.classList.add('is-awake'));
  at(2100 * t, () => shockPhone(.15));                    // lands on its front
  steps.forEach((st, i) => {
    const on = 2200 + i * 1000;
    at(on * t, () => st.classList.add('is-on'));
    if (i < 2) at((on + 650) * t, () => { st.classList.add('is-checked'); setPct(33 * (i + 1) + (i ? 1 : 0)); shockPhone(); });
  });
  at(4900 * t, () => phone.classList.add('is-progress'));
}
function resetVerify() {
  timers.forEach(clearTimeout); timers = [];
  cancelAnimationFrame(raf);
  verify.classList.remove('in', 'is-live');
  phone.classList.remove('is-awake', 'is-progress');
  steps.forEach(st => st.classList.remove('is-on', 'is-checked'));
  phone.style.setProperty('--pct', 0); pctNow = 0; ringNum.textContent = '0%';
  pose(-172, 12, .88, 50);
}
let verifyOn = false;
new IntersectionObserver(([en]) => {
  if (en.isIntersecting && en.intersectionRatio >= 0.35 && !verifyOn) { verifyOn = true; playVerify(); }
  else if (!en.isIntersecting && verifyOn) { verifyOn = false; resetVerify(); }
}, { threshold: [0, 0.35] }).observe(verify);

// the phone leans slightly toward the cursor
if (fine && !reduced) {
  const stage = $('.verify__stage', verify);
  stage.addEventListener('pointermove', e => {
    const r = stage.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    tilt.style.setProperty('--ry', (x * 12).toFixed(2) + 'deg');
    tilt.style.setProperty('--rx', (-y * 8).toFixed(2) + 'deg');
  });
  stage.addEventListener('pointerleave', () => { tilt.style.setProperty('--ry', '0deg'); tilt.style.setProperty('--rx', '0deg'); });
}

/* ---------- Language switcher ---------- */
const I = window.PALECX_I18N;
const EN = { ...I.en };
const target = (el) => $('.mag__in', el) || el;
$$('[data-i18n]').forEach((el) => { if (!(el.dataset.i18n in EN)) EN[el.dataset.i18n] = target(el).innerHTML; });
EN.show_less = 'Show fewer';
EN.f_org_work = EN.f_org_work || 'Field of study or profession';
let lang = 'en';
try { const s = localStorage.getItem('palecx-lang'); if (I.langs.some((l) => l.code === s)) lang = s; } catch {}
const tr = (key) => (I[lang] && I[lang][key]) ?? EN[key] ?? '';
let noteState = 'default';
const noteEl = $('#form-note');
function renderNote() { noteEl.textContent = tr('note_' + noteState).replace('{mail}', CONTACT_EMAIL); }
function applyLang() {
  document.documentElement.lang = lang;
  $$('[data-i18n]').forEach((el) => { target(el).innerHTML = tr(el.dataset.i18n); });
  $$('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', tr(el.dataset.i18nAria)));
  document.title = tr('title');
  renderNote();
  $$('.lang__item').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.code === lang)));
  $$('[data-tabs]').forEach((c) => c._rest && c._rest());
}
const lBtn = $('#lang-btn'), lMenu = $('#lang-menu');
I.langs.forEach((l) => {
  const li = document.createElement('li'); li.role = 'none';
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'lang__item t-label'; b.role = 'menuitemradio'; b.dataset.code = l.code; b.textContent = l.name;
  b.setAttribute('lang', l.code);
  li.appendChild(b); lMenu.appendChild(li);
});
function setMenu(open) {
  lMenu.hidden = !open;
  lBtn.setAttribute('aria-expanded', String(open));
  if (open) (lMenu.querySelector('[aria-checked="true"]') || lMenu.querySelector('button')).focus();
}
lBtn.addEventListener('click', () => setMenu(lMenu.hidden));
lMenu.addEventListener('click', (e) => {
  const b = e.target.closest('.lang__item'); if (!b) return;
  lang = b.dataset.code;
  try { localStorage.setItem('palecx-lang', lang); } catch {}
  applyLang(); setMenu(false); lBtn.focus();
});
document.addEventListener('pointerdown', (e) => { if (!lMenu.hidden && !lMenu.contains(e.target) && !lBtn.contains(e.target)) setMenu(false); });
document.addEventListener('keydown', (e) => {
  if (lMenu.hidden) return;
  if (e.key === 'Escape') { setMenu(false); lBtn.focus(); }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const items = $$('.lang__item'); const i = items.indexOf(document.activeElement);
    items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
  }
});

/* ---------- Contact form ---------- */
const form = $('#contact-form');
let role = 'work';
const orgLabel = $('#org-label'), msgWrap = $('#msg-wrap');
function setRole(r) {
  role = r;
  $$('#role-tabs .tab').forEach((t) => { const on = t.dataset.roleTab === r; t.classList.toggle('is-active', on); t.setAttribute('aria-selected', String(on)); });
  $('#role-tabs')._rest();
  orgLabel.dataset.i18n = r === 'work' ? 'f_org_work' : 'f_org_company';
  orgLabel.innerHTML = tr(orgLabel.dataset.i18n);
  msgWrap.hidden = r === 'work';
}
$$('#role-tabs .tab').forEach((t) => t.addEventListener('click', () => setRole(t.dataset.roleTab)));
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-role]');
  if (a) setRole(a.dataset.role);
});
const roleParam = new URLSearchParams(location.search).get('role');
if (roleParam === 'work' || roleParam === 'company') setRole(roleParam);
form.addEventListener('submit', (e) => {
  e.preventDefault();
  let ok = true;
  for (const f of $$('[required]', form)) {
    const bad = !f.value.trim() || (f.type === 'email' && !f.checkValidity());
    f.setAttribute('aria-invalid', String(bad));
    if (bad) ok = false;
  }
  if (!ok) { noteState = 'fill'; renderNote(); $('[aria-invalid="true"]', form).focus(); return; }
  const d = Object.fromEntries(new FormData(form));
  const subject = role === 'work' ? 'PALECX waitlist / application' : 'PALECX: test our AI';
  const body = `${d.message ? d.message + '\n\n' : ''}${d.org}\n— ${d.name} (${d.email})`;
  location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  noteState = 'open'; renderNote();
});

applyLang();

/* ---------- One swipe, one section (desktop trackpad or wheel) ----------
   A single wheel or trackpad gesture glides to the next section. A section taller than the
   window scrolls normally until its end is in view; the next gesture then moves on.
   Touch screens, small windows and reduced motion keep the browser's own scrolling. */
(() => {
  if (!fine || reduce) return;
  const ids = ['top', 'roles', 'verify', 'companies', 'team', 'contact']; // the FAQ sits in the Team stop: both fit one screen
  const secs = ids.map((id) => document.getElementById(id)).filter(Boolean);
  const EDGE = 140, FRESH_GAP = 160;
  let busy = false, needFresh = false, lastWheel = 0;

  // tight sections have little top padding, so stop a little above them to clear the nav bar
  const docY = (el) => el.getBoundingClientRect().top + scrollY - (el.classList.contains('section--tight') ? 48 : 0);
  const maxY = () => document.documentElement.scrollHeight - innerHeight;
  const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function glide(to) {
    to = Math.max(0, Math.min(maxY(), Math.round(to)));
    const from = scrollY, dist = to - from;
    if (Math.abs(dist) < 2) return;
    busy = true;
    const dur = Math.min(1100, 650 + Math.abs(dist) * 0.18);
    const t0 = performance.now();
    root.style.scrollBehavior = 'auto';
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      scrollTo(0, from + dist * ease(t));
      if (t < 1) requestAnimationFrame(step);
      else { root.style.scrollBehavior = ''; busy = false; needFresh = true; }
    };
    requestAnimationFrame(step);
  }

  function plan(dir) {
    const tops = secs.map(docY);
    const y = scrollY, H = innerHeight, end = maxY();
    let i = 0;
    for (let k = 0; k < tops.length; k++) if (tops[k] - 64 <= y) i = k;
    const bottom = i + 1 < tops.length ? tops[i + 1] : end + H;
    if (dir > 0) {
      if (y >= end - 4) return null;                       // page end
      if (bottom - (y + H) > EDGE) return false;           // more of this section below: scroll natively
      return i + 1 < tops.length ? tops[i + 1] : end;      // next section (or the page end)
    }
    if (y <= 4) return null;
    if (y - tops[i] > EDGE && bottom - tops[i] > H) return false; // inside a tall section: native
    if (y - tops[i] > 4 && bottom - tops[i] <= H) return tops[i]; // short section, not at its top
    if (i === 0) return 0;
    return Math.max(tops[i - 1], tops[i] - H);              // previous section, bottom-aligned if tall
  }

  addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    if (e.target.closest('textarea, select, .lang__menu')) return;
    const now = performance.now();
    const gap = now - lastWheel; lastWheel = now;
    if (busy) { e.preventDefault(); return; }
    if (needFresh) {                       // let the trackpad's tail end before a new gesture counts
      if (gap < FRESH_GAP) { e.preventDefault(); return; }
      needFresh = false;
    }
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    if (Math.abs(dy) < 2) return;
    const to = plan(Math.sign(dy));
    if (to === false) return;              // native scrolling
    e.preventDefault();
    if (to === null) return;
    glide(to);
  }, { passive: false });
})();
