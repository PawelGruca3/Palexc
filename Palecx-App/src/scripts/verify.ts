import { ready } from './form-kit';
import { statusView, type MeSummary } from '../lib/status';

// "Verifica l'identità": consenso biometrico separato (art. 9 GDPR) → sessione Didit.
const box = document.querySelector<HTMLElement>('[data-verify]');
if (box) init(box);

function init(box: HTMLElement): void {
  const form = box.querySelector<HTMLFormElement>('[data-verify-form]')!;
  const consent = box.querySelector<HTMLInputElement>('[data-consent]')!;
  const consentError = box.querySelector<HTMLElement>('[data-consent-error]')!;
  const button = box.querySelector<HTMLButtonElement>('[data-start]')!;
  const done = box.dataset.done ?? '/';

  const show = (name: string) => {
    box.querySelectorAll<HTMLElement>('[data-msg]').forEach((el) => (el.hidden = el.dataset.msg !== name));
    if (name === 'openEmail' || name === 'attempts') form.hidden = true;
  };

  // Chi ha già un esito (o non ha la sessione) non deve vedere il bottone.
  void fetch('/api/me')
    .then(async (res) => {
      if (res.status === 401) return show('openEmail');
      if (!res.ok) return;
      const view = statusView((await res.json()) as MeSummary);
      if (view === 'approved' || view === 'checking' || view === 'age') location.replace(done);
      else if (view === 'final') show('attempts');
    })
    .catch(() => undefined);

  consent.addEventListener('change', () => {
    consentError.hidden = true;
    consent.removeAttribute('aria-invalid');
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.hasAttribute('data-loading')) return;
    if (!consent.checked) {
      consentError.hidden = false;
      consent.setAttribute('aria-invalid', 'true');
      consent.focus();
      return;
    }
    button.toggleAttribute('data-loading', true);
    button.setAttribute('aria-busy', 'true');
    try {
      const res = await fetch('/api/id/start', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ consentBiometric: true }),
      });
      const answer = (await res.json().catch(() => ({}))) as { url?: unknown; error?: string };
      if (res.ok && typeof answer.url === 'string') {
        location.assign(answer.url);
        return;
      }
      if (res.status === 401 || answer.error === 'email') show('openEmail');
      else if (answer.error === 'attempts') show('attempts');
      else if (answer.error === 'status') location.replace(done);
      else show('server');
    } catch {
      show('network');
    }
    button.removeAttribute('data-loading');
    button.removeAttribute('aria-busy');
  });
  ready(form);
}
