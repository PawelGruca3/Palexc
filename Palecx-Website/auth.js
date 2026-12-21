/* Sign-in flow (prototype). Nothing here talks to a server and nothing is stored:
   the email, name, password and school only live in this page's memory until you leave it.
   The one-time code is the same every time for now. */
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const CODE = '123456';

/* ---------- language ---------- */
const I = window.PALECX_I18N;
const EN = { ...I.en };
$$('[data-i18n]').forEach((el) => { if (!(el.dataset.i18n in EN)) EN[el.dataset.i18n] = el.innerHTML; });
let lang = 'en';
try { const s = localStorage.getItem('palecx-lang'); if (I.langs.some((l) => l.code === s)) lang = s; } catch {}
const tr = (key) => (I[lang] && I[lang][key]) ?? EN[key] ?? '';
function applyLang() {
  document.documentElement.lang = lang;
  $$('[data-i18n]').forEach((el) => { el.innerHTML = tr(el.dataset.i18n); });
  document.title = tr('au_title');
  $$('.lang__item').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.code === lang)));
  $$('.auth__err').forEach((e) => { if (e.dataset.key) e.textContent = tr(e.dataset.key); });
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

/* ---------- steps ---------- */
const state = { email: '' };
const steps = $$('.auth__step');
function show(name, push = true) {
  steps.forEach((s) => { s.hidden = s.dataset.step !== name; });
  if (push) history.pushState({ step: name }, '', '#' + name);
  $$('[data-bind="email"]').forEach((el) => { el.textContent = state.email; });
  const cur = $(`[data-step="${name}"]`);
  $$('.auth__err', cur).forEach((e) => { e.textContent = ''; delete e.dataset.key; });
  $$('[aria-invalid]', cur).forEach((i) => i.removeAttribute('aria-invalid'));
  const first = $('input,select', cur);
  if (first && matchMedia('(pointer: fine)').matches) first.focus({ preventScroll: true });
}
addEventListener('popstate', (e) => {
  const s = e.state && e.state.step;
  show(s && state.email ? s : 'email', false);
});
history.replaceState({ step: 'email' }, '', location.pathname);
$$('[data-go]').forEach((b) => b.addEventListener('click', () => show(b.dataset.go)));

function fail(step, input, key) {
  const err = $('.auth__err', $(`[data-step="${step}"]`));
  if (err) { err.dataset.key = key; err.textContent = tr(key); }
  if (input) { input.setAttribute('aria-invalid', 'true'); input.focus(); }
}
const clear = (step) => {
  const cur = $(`[data-step="${step}"]`);
  $$('[aria-invalid]', cur).forEach((i) => i.removeAttribute('aria-invalid'));
  $$('.auth__err', cur).forEach((e) => { e.textContent = ''; delete e.dataset.key; });
};
const form = (step) => $(`[data-step="${step}"] form`);
const field = (step, name) => form(step).elements[name];
$$('.auth__step input').forEach((i) => i.addEventListener('input', () => clear(i.closest('.auth__step').dataset.step)));

/* 1 email */
form('email').addEventListener('submit', (e) => {
  e.preventDefault();
  const i = field('email', 'email');
  if (!i.value.trim() || !i.checkValidity()) return fail('email', i, 'au_err_email');
  state.email = i.value.trim();
  show('method');
});

/* 2 password (any password goes through for now) */
form('method').addEventListener('submit', (e) => {
  e.preventDefault();
  const i = field('method', 'password');
  if (!i.value) return fail('method', i, 'au_err_pw');
  i.value = '';
  show('school');
});

/* 3 name -> the code is "sent" */
const nameForm = form('name');
const nameBtn = $('button[type="submit"]', nameForm);
const nameOk = () => { nameBtn.disabled = !(field('name', 'first').value.trim() && field('name', 'last').value.trim()); };
nameForm.addEventListener('input', nameOk);
nameForm.addEventListener('submit', (e) => { e.preventDefault(); nameOk(); if (!nameBtn.disabled) show('code'); });

/* 4 code */
const codeForm = form('code');
const codeBtn = $('button[type="submit"]', codeForm);
const codeIn = field('code', 'code');
codeIn.addEventListener('input', () => { codeIn.value = codeIn.value.replace(/\D/g, '').slice(0, 6); codeBtn.disabled = codeIn.value.length !== 6; });
codeForm.addEventListener('submit', (e) => {
  e.preventDefault();
  if (codeIn.value !== CODE) return fail('code', codeIn, 'au_err_code');
  codeIn.value = ''; codeBtn.disabled = true;
  show('school');
});
$('[data-resend]').addEventListener('click', () => {
  const err = $('.auth__err', $('[data-step="code"]'));
  err.dataset.key = 'au_resent'; err.textContent = tr('au_resent');
});

/* 5 school (optional) */
const SCHOOLS = ['CODE University of Applied Sciences, Berlin', 'Freie Universität Berlin', 'Humboldt-Universität zu Berlin', 'Technische Universität Berlin',
  'Hertie School, Berlin', 'ESMT Berlin', 'Universität Potsdam', 'Ludwig-Maximilians-Universität München', 'Technische Universität München',
  'Universität Heidelberg', 'RWTH Aachen University', 'Universität zu Köln', 'Goethe-Universität Frankfurt', 'Universität Hamburg',
  'Universität Wien', 'ETH Zürich', 'Università Bocconi, Milano', 'Politecnico di Milano', 'Uniwersytet Warszawski', 'Politechnika Warszawska'];
const schoolForm = form('school');
const schoolIn = field('school', 'school');
const schoolBtn = $('button[type="submit"]', schoolForm);
const list = $('#school-list');
function renderList() {
  const q = schoolIn.value.trim().toLowerCase();
  const hits = q.length < 2 ? [] : SCHOOLS.filter((s) => s.toLowerCase().includes(q)).slice(0, 6);
  list.replaceChildren(...hits.map((s) => { const li = document.createElement('li'); li.role = 'option'; li.textContent = s; return li; }));
  list.hidden = !hits.length || (hits.length === 1 && hits[0].toLowerCase() === q);
  schoolIn.setAttribute('aria-expanded', String(!list.hidden));
  schoolBtn.disabled = q.length < 2;
}
schoolIn.addEventListener('input', renderList);
list.addEventListener('pointerdown', (e) => {
  const li = e.target.closest('li'); if (!li) return;
  e.preventDefault(); schoolIn.value = li.textContent; renderList();
});
schoolForm.addEventListener('submit', (e) => { e.preventDefault(); if (!schoolBtn.disabled) { list.hidden = true; show('phone'); } });

/* 6 phone */
const phoneForm = form('phone');
const phoneBtn = $('button[type="submit"]', phoneForm);
const phoneIn = field('phone', 'phone');
phoneIn.addEventListener('input', () => { phoneIn.value = phoneIn.value.replace(/[^\d\s()-]/g, ''); phoneBtn.disabled = phoneIn.value.replace(/\D/g, '').length < 6; });
phoneForm.addEventListener('submit', (e) => { e.preventDefault(); if (!phoneBtn.disabled) show('done'); });

applyLang();
