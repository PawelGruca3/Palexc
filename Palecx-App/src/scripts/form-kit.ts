import type { ErrorCode } from '../lib/validation';

// Pezzi comuni ai moduli (iscrizione, aziende): errori sotto il campo, focus sul primo, bottone in caricamento.
// Ogni controllo ha data-field="<chiave>", ogni errore data-field-error="<chiave>".

export interface FieldErrors {
  show(found: Partial<Record<string, ErrorCode>>): boolean;
  clearAll(): void;
}

export function fieldErrors(
  form: HTMLFormElement,
  order: readonly string[],
  text: (field: string, code: ErrorCode) => string,
): FieldErrors {
  const controls = (field: string) => [...form.querySelectorAll<HTMLElement>(`[data-field="${field}"]`)];
  const clear = (field: string) => {
    const el = form.querySelector<HTMLElement>(`[data-field-error="${field}"]`);
    if (el) {
      el.hidden = true;
      el.textContent = '';
    }
    controls(field).forEach((c) => c.removeAttribute('aria-invalid'));
  };
  form.addEventListener('input', (event) => {
    const field = (event.target as HTMLElement).dataset.field;
    if (field) clear(field);
  });
  return {
    clearAll: () => order.forEach(clear),
    show(found) {
      let first: HTMLElement | undefined;
      for (const field of order) {
        const code = found[field];
        const el = form.querySelector<HTMLElement>(`[data-field-error="${field}"]`);
        if (!code || !el) continue;
        el.textContent = text(field, code);
        el.hidden = false;
        const list = controls(field);
        list.forEach((c) => c.setAttribute('aria-invalid', 'true'));
        first ??= list[0];
      }
      first?.focus();
      return Boolean(first);
    },
  };
}

export function setLoading(button: HTMLButtonElement, on: boolean): void {
  button.toggleAttribute('data-loading', on);
  if (on) {
    button.setAttribute('aria-busy', 'true');
    button.setAttribute('aria-disabled', 'true');
  } else {
    button.removeAttribute('aria-busy');
    button.removeAttribute('aria-disabled');
  }
}

export type PostResult =
  | { ok: true; status: number; answer: Record<string, unknown> }
  | { ok: false; status: number; answer: { error?: string; errors?: Record<string, ErrorCode> } }
  | { ok: false; status: 0; answer: { error: 'network' } };

export async function postJson(url: string, payload: unknown): Promise<PostResult> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const answer = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: res.ok, status: res.status, answer } as PostResult;
  } catch {
    return { ok: false, status: 0, answer: { error: 'network' } };
  }
}

/** Valore di testo non vuoto, altrimenti undefined (il controllo dice "obbligatorio", non "non valido"). */
export function pick(data: FormData, key: string): string | undefined {
  const value = data.get(key);
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

/**
 * Il modulo (o il pulsante) è pronto: da qui i clic arrivano al suo script. Se qualcuno aveva già
 * cliccato prima (lo script inline di Base.astro l'ha fermato e segnato), lo si rifà adesso.
 */
export function ready(el: HTMLFormElement | HTMLButtonElement): void {
  el.setAttribute('data-ready', '');
  if (!el.hasAttribute('data-pending')) return;
  el.removeAttribute('data-pending');
  if (el instanceof HTMLFormElement) el.requestSubmit();
  else el.click();
}
