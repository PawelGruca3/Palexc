const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];

// TODO: replace with the real PALECX inbox before publishing.
const CONTACT_EMAIL = 'hello@palecx.example';
$('#mail-text').textContent = CONTACT_EMAIL;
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
const spyMap = { how: 'how', roles: 'roles', verify: 'roles', languages: 'roles', team: 'team', faq: 'faq', contact: 'contact' };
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

/* ---------- Roles: show all ---------- */
const moreBtn = $('#more-roles');
const extras = $$('.role--extra');
moreBtn.addEventListener('click', () => {
  const open = moreBtn.getAttribute('aria-expanded') !== 'true';
  extras.forEach((c) => { c.hidden = !open; });
  moreBtn.setAttribute('aria-expanded', String(open));
  $('.mag__in', moreBtn).textContent = open ? 'Show fewer' : 'Show all roles';
});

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
