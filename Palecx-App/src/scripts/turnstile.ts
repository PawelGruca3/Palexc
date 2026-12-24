// Controllo anti-bot Cloudflare Turnstile, caricato solo sulle pagine con un modulo.
// Se lo script non arriva (blocco pubblicità, rete) o non dà un token entro 8 s, il modulo lo dice (punto critico 5)
// e riprova da solo: ricaricare la pagina farebbe perdere quello che lo studente ha scritto.

interface TurnstileApi {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  reset(widgetId?: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const WAIT_MS = 8000;
const RETRY_MS = 3000;
let loading: Promise<boolean> | null = null;

function loadScript(): Promise<boolean> {
  if (window.turnstile) return Promise.resolve(true);
  loading ??= new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = SRC;
    script.async = true;
    script.onload = () => resolve(Boolean(window.turnstile));
    script.onerror = () => {
      script.remove();
      loading = null; // così il prossimo tentativo lo richiede davvero
      resolve(false);
    };
    document.head.append(script);
  });
  return loading;
}

export function setupTurnstile(box: HTMLElement): void {
  const widget = box.querySelector<HTMLElement>('[data-turnstile-widget]');
  const error = box.querySelector<HTMLElement>('[data-turnstile-error]');
  if (!widget || !error) return;
  const showBlocked = () => showCaptchaMissing(box);
  const sitekey = box.dataset.sitekey;
  if (!sitekey) {
    showBlocked();
    return;
  }
  const timer = window.setTimeout(showBlocked, WAIT_MS);
  const load = () => void loadScript().then((ok) => {
    if (!ok || !window.turnstile) {
      window.clearTimeout(timer);
      showBlocked();
      window.setTimeout(load, RETRY_MS);
      return;
    }
    box.dataset.widgetId = window.turnstile.render(widget, {
      sitekey,
      language: box.dataset.locale,
      theme: 'dark',
      size: 'flexible',
      callback: (token: string) => {
        window.clearTimeout(timer);
        box.dataset.token = token;
        box.dataset.ready = '';
        error.hidden = true;
      },
      'expired-callback': () => clearToken(box),
      'error-callback': () => {
        clearToken(box);
        showBlocked();
      },
    });
  });
  load();
}

/** L'avviso accanto al bottone; sparisce da solo quando il token arriva. */
export function showCaptchaMissing(box: HTMLElement): void {
  if (!box.dataset.token) box.querySelector<HTMLElement>('[data-turnstile-error]')!.hidden = false;
}

function clearToken(box: HTMLElement): void {
  delete box.dataset.token;
  delete box.dataset.ready;
}

export function turnstileToken(box: HTMLElement): string {
  return box.dataset.token ?? '';
}

/** Un token vale una volta sola: dopo un rifiuto del server se ne chiede uno nuovo. */
export function resetTurnstile(box: HTMLElement): void {
  clearToken(box);
  window.turnstile?.reset(box.dataset.widgetId);
}
