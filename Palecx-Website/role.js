/* Role pages: language switcher, mobile menu and the page title. No other scripts run here. */
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
// The waitlist is the PALECX app, served at the same address. Its sign-up path per language (Palecx-App/src/i18n/routes.ts).
const APP_JOIN = { en: 'join', de: 'anmelden', it: 'iscriviti', pl: 'dolacz' };
$('#year').textContent = new Date().getFullYear();

const I = window.PALECX_I18N;
const EN = { ...I.en };
$$('[data-i18n]').forEach((el) => { if (!(el.dataset.i18n in EN)) EN[el.dataset.i18n] = el.innerHTML; });
let lang = 'en';
try { const s = localStorage.getItem('palecx-lang'); if (I.langs.some((l) => l.code === s)) lang = s; } catch {}
const tr = (key) => (I[lang] && I[lang][key]) ?? EN[key] ?? '';
const roleKey = document.body.dataset.roleKey;

function applyLang() {
  document.documentElement.lang = lang;
  $$('[data-i18n]').forEach((el) => { el.innerHTML = tr(el.dataset.i18n); });
  document.title = tr(roleKey) + ' — PALECX';
  $$('[data-apply]').forEach((el) => { el.href = `/${lang}/${APP_JOIN[lang]}/`; });
  $$('.lang__item').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.code === lang)));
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

const menu = $('#menu'), menuBtn = $('.menu-btn');
menuBtn.addEventListener('click', () => {
  const open = !menu.classList.contains('is-open');
  menu.classList.toggle('is-open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
});

applyLang();
