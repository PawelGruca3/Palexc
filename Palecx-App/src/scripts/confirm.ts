import { ready } from './form-kit';
// La conferma consuma il token solo con il bottone (POST): gli antivirus delle email
// universitarie aprono i link da soli, e un GET non deve bastare (spec §6).
const box = document.querySelector<HTMLElement>('[data-confirm]');

if (box) {
  const token = new URLSearchParams(location.search).get('token')?.trim() ?? '';
  const withToken = box.querySelector<HTMLElement>('[data-has-token]')!;
  const withoutToken = box.querySelector<HTMLElement>('[data-no-token]')!;
  const button = box.querySelector<HTMLButtonElement>('[data-confirm-button]')!;
  const error = box.querySelector<HTMLElement>('[data-confirm-error]')!;

  if (!token) withoutToken.hidden = false;
  else withToken.hidden = false;

  const fail = (text: string) => {
    error.textContent = text;
    error.hidden = false;
  };

  button.addEventListener('click', async () => {
    if (button.hasAttribute('data-loading')) return;
    button.toggleAttribute('data-loading', true);
    button.setAttribute('aria-busy', 'true');
    error.hidden = true;
    try {
      const res = await fetch('/api/verify-email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token, locale: box.dataset.locale }),
      });
      const answer = (await res.json().catch(() => ({}))) as { next?: unknown };
      // 200 → verifica o "sei in lista"; 410 → modulo con l'avviso "link scaduto".
      if ((res.ok || res.status === 410) && typeof answer.next === 'string' && answer.next.startsWith('/')) {
        location.assign(answer.next);
        return;
      }
      fail(box.dataset.server ?? '');
    } catch {
      fail(box.dataset.network ?? '');
    }
    button.removeAttribute('data-loading');
    button.removeAttribute('aria-busy');
  });
  ready(button);
}
