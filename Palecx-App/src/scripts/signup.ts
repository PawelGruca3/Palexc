import { isReferralCode } from '../lib/referral';
import { parseSignup, type ErrorCode } from '../lib/validation';
import { fieldErrors, pick, postJson, ready, setLoading } from './form-kit';
import { resetTurnstile, setupTurnstile, showCaptchaMissing, turnstileToken } from './turnstile';

type Messages = Record<string, string>;

// Ordine dei campi sulla pagina: il focus va al primo con un errore.
const ORDER = [
  'firstName',
  'lastName',
  'email',
  'password',
  'passwordConfirm',
  'country',
  'university',
  'program',
  'field',
  'level',
  'languages',
  'hoursPerWeek',
  'workStatus',
  'consentPrivacy',
] as const;
const CHOICES = new Set(['country', 'field', 'level', 'workStatus']);
const MAX_LANGUAGES = 6;

/** Testo dell'errore per un campo, dalle regole condivise con il server (`parseSignup`). */
export function messageFor(field: string, code: ErrorCode, e: Messages): string {
  if (field === 'email' && code === 'invalid') return e.email!;
  if (field === 'languages') return code === 'required' ? e.languages! : code === 'too_many' ? e.too_many! : e.duplicate!;
  if (field === 'consentPrivacy') return e.consent!;
  if (code === 'required' && CHOICES.has(field)) return e.choose!;
  return e[code] ?? e.invalid!;
}

const form = document.querySelector<HTMLFormElement>('[data-signup]');
if (form) init(form);

function init(form: HTMLFormElement): void {
  const errors = JSON.parse(form.dataset.errors ?? '{}') as Messages;
  const body = form.querySelector<HTMLElement>('[data-form-body]')!;
  const status = form.querySelector<HTMLElement>('[data-form-status]')!;
  const submit = form.querySelector<HTMLButtonElement>('[data-submit]')!;
  const captcha = form.querySelector<HTMLElement>('[data-turnstile]')!;
  const rows = form.querySelector<HTMLOListElement>('[data-lang-rows]')!;
  const add = form.querySelector<HTMLButtonElement>('[data-lang-add]')!;
  const sent = document.querySelector<HTMLElement>('[data-sent]')!;
  const expired = document.querySelector<HTMLElement>('[data-expired]');

  body.inert = false;
  const steps = [...form.querySelectorAll<HTMLElement>('[data-step]')];
  const bars = form.querySelectorAll<HTMLElement>('[data-progress] li');
  setupTurnstile(captcha);
  if (new URLSearchParams(location.search).get('link') === 'expired' && expired) expired.hidden = false;

  // ---------- lingue: da 1 a 6 righe ----------
  const languageRows = () => [...rows.querySelectorAll<HTMLLIElement>('[data-lang-row]')];
  const renumber = () => {
    const all = languageRows();
    all.forEach((row, i) => {
      const n = String(i + 1);
      row.querySelectorAll('[data-n]').forEach((el) => (el.textContent = n));
      const code = row.querySelector<HTMLSelectElement>('[data-lang-code]')!;
      const level = row.querySelector<HTMLSelectElement>('[data-lang-level]')!;
      code.id = `lang-code-${n}`;
      level.id = `lang-level-${n}`;
      code.labels[0]?.setAttribute('for', code.id);
      row.querySelectorAll('label')[1]?.setAttribute('for', level.id);
      const remove = row.querySelector<HTMLButtonElement>('[data-lang-remove]')!;
      remove.hidden = i === 0;
      remove.setAttribute('aria-label', `${form.dataset.removeLabel} ${n}`);
    });
    add.hidden = all.length >= MAX_LANGUAGES;
  };
  add.addEventListener('click', () => {
    const first = languageRows()[0]!;
    const row = first.cloneNode(true) as HTMLLIElement;
    row.querySelector<HTMLSelectElement>('[data-lang-code]')!.value = '';
    row.querySelector<HTMLSelectElement>('[data-lang-level]')!.value = 'native';
    row.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
    rows.append(row);
    renumber();
    row.querySelector<HTMLSelectElement>('[data-lang-code]')!.focus();
  });
  rows.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest('[data-lang-remove]');
    if (!button) return;
    const row = button.closest('[data-lang-row]')!;
    const index = languageRows().indexOf(row as HTMLLIElement);
    row.remove();
    renumber();
    languageRows()[Math.max(0, index - 1)]?.querySelector('select')?.focus();
  });

  // ---------- errori ----------
  const fields = fieldErrors(form, ORDER, (field, code) => messageFor(field, code, errors));
  const showStatus = (text: string) => {
    status.textContent = text;
    status.hidden = false;
  };

  // ---------- invio ----------
  const read = () => {
    const data = new FormData(form);
    const hours = pick(data, 'hoursPerWeek');
    const ref = new URLSearchParams(location.search).get('ref')?.trim().toUpperCase() ?? '';
    return {
      firstName: pick(data, 'firstName'),
      lastName: pick(data, 'lastName'),
      email: pick(data, 'email'),
      password: pick(data, 'password'),
      country: pick(data, 'country'),
      university: pick(data, 'university'),
      program: pick(data, 'program'),
      field: pick(data, 'field'),
      level: pick(data, 'level'),
      languages: languageRows()
        .map((row) => ({
          code: row.querySelector<HTMLSelectElement>('[data-lang-code]')!.value,
          level: row.querySelector<HTMLSelectElement>('[data-lang-level]')!.value,
        }))
        .filter((l) => l.code !== ''),
      hoursPerWeek: hours === undefined ? undefined : Number(hours),
      workStatus: pick(data, 'workStatus'),
      locale: form.dataset.locale,
      ref: isReferralCode(ref) ? ref : undefined,
      consentPrivacy: data.has('consentPrivacy') ? true : undefined,
      turnstileToken: turnstileToken(captcha) || undefined,
    };
  };

  // ---------- passi ----------
  const at = () => steps.findIndex((s) => !s.hidden);
  const go = (n: number) => {
    steps.forEach((s, i) => (s.hidden = i !== n));
    bars.forEach((b, i) => {
      b.toggleAttribute('data-done', i < n);
      if (i === n) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
    steps[n]!.querySelector<HTMLElement>('legend')!.focus({ preventScroll: true });
    form.closest('.card')?.scrollIntoView({ block: 'nearest' });
  };
  /** Gli errori del passo aperto; il focus va al primo. */
  const showHere = (found: Partial<Record<string, ErrorCode>>) => {
    const here = steps[at()]!;
    return fields.show(Object.fromEntries(Object.entries(found).filter(([name]) => here.querySelector(`[data-field-error="${name}"]`))));
  };
  /** Se manca qualcosa in un passo già passato si torna lì. */
  const showAnywhere = (found: Partial<Record<string, ErrorCode>>) => {
    const n = steps.findIndex((s) => Object.keys(found).some((name) => s.querySelector(`[data-field-error="${name}"]`)));
    if (n >= 0 && n !== at()) go(n);
    return n >= 0 && fields.show(found);
  };
  /** La ripetizione deve essere uguale alla password: lo sa solo il modulo, il server non la riceve. */
  const mismatch = (): Partial<Record<string, ErrorCode>> => {
    const again = form.elements.namedItem('passwordConfirm') as HTMLInputElement | null;
    const first = form.elements.namedItem('password') as HTMLInputElement | null;
    return again && first && again.value !== first.value ? { passwordConfirm: again.value === '' ? 'required' : 'mismatch' } : {};
  };
  const next = () => {
    fields.clearAll();
    const parsed = parseSignup(read());
    const found = { ...(parsed.ok ? {} : parsed.errors), ...mismatch() };
    if (!showHere(found)) go(at() + 1);
  };
  form.querySelectorAll('[data-next]').forEach((b) => b.addEventListener('click', next));
  form.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => go(at() - 1)));
  form.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || at() === steps.length - 1 || !(e.target instanceof HTMLInputElement)) return;
    e.preventDefault(); // Invio va al passo dopo, non spedisce
    next();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.hasAttribute('data-loading')) return;
    status.hidden = true;
    fields.clearAll();

    const payload = read();
    const parsed = parseSignup(payload);
    if (showAnywhere(mismatch())) return;
    if (!parsed.ok) {
      const { turnstileToken: captchaMissing, ...found } = parsed.errors;
      if (showAnywhere(found)) return;
      if (captchaMissing) return showCaptchaMissing(captcha);
    }

    setLoading(submit, true);
    const result = await postJson('/api/signup', payload);
    setLoading(submit, false);
    if (result.ok) {
      sent.querySelector('[data-sent-email]')!.textContent = payload.email ?? '';
      const inbox = sent.querySelector<HTMLAnchorElement>('[data-inbox]')!;
      if (typeof result.answer.inbox === 'string') {
        inbox.href = result.answer.inbox;
        inbox.hidden = false;
      }
      form.hidden = true;
      document.querySelector<HTMLElement>('[data-join-head]')!.hidden = true;
      if (expired) expired.hidden = true;
      sent.hidden = false;
      sent.focus();
      return;
    }
    resetTurnstile(captcha);
    const answer = result.answer as { error?: string; errors?: Record<string, ErrorCode> };
    if (answer.errors && showAnywhere(answer.errors)) return;
    if (result.status === 0) return showStatus(errors.network!);
    showStatus(answer.error === 'captcha' ? (form.dataset.captchaRejected ?? '') : errors.server!);
  });
  ready(form);
}
