/**
 * Adattatore Didit (verifica identità). Documentazione letta il 15/12/2026, API v3:
 *   https://docs.didit.me/sessions-api/create-session.md
 *   https://docs.didit.me/integration/webhooks.md
 *   https://docs.didit.me/integration/verification-statuses.md
 *
 * - Creazione sessione: POST https://verification.didit.me/v3/session/
 *   header `x-api-key: <DIDIT_API_KEY>`, corpo JSON { workflow_id, vendor_data, callback, language }.
 *   Risposta 201: `session_id`, `url` (pagina Didit dove mandare l'utente).
 * - Firma webhook: HMAC-SHA256 in esadecimale con il segreto del webhook.
 *   `X-Signature`    = HMAC del corpo grezzo, byte per byte (quello che usiamo per primo);
 *   `X-Signature-V2` = HMAC del JSON con chiavi ordinate e senza spazi (accettato anche questo).
 *   `X-Timestamp`    = secondi Unix; si rifiuta se |adesso − timestamp| > 300 s.
 *   Dopo una rotazione del segreto arrivano anche gli header `*-Previous` (non li usiamo).
 * - Payload: `session_id`, `status` ("Approved", "Declined", "In Review", "Expired", "Abandoned",
 *   "Kyc Expired", "Not Started", "In Progress", "Awaiting User", "Resubmitted"), `created_at`
 *   (momento dell'aggiornamento: è il nostro `eventAt`; l'ordine di consegna non è garantito),
 *   `timestamp` (invio), `vendor_data` (il nostro id iscritto), `decision`.
 * - Età: `decision.id_verifications[].age` (intero) oppure `date_of_birth` (YYYY-MM-DD).
 *   `adult` = età ≥ 18; se nessuno dei due c'è, `adult = null` (e lo store lo tratta come rifiuto per età).
 *
 * Le interfacce sono quelle del piano (Task 5); cambia solo l'interno.
 */
import type { Locale } from '../i18n/locales';
import { hmacHex, timingSafeEqualHex } from '../lib/crypto';
import type { DeclineReason, IdResult, IdStatus } from './store';

export const DIDIT_API = 'https://verification.didit.me/v3/session/';
const WINDOW_S = 300;

export interface Didit {
  createSession(input: { applicantId: string; locale: Locale; callbackUrl: string }): Promise<{ sessionId: string; url: string }>;
  /** L'esito chiesto a Didit: serve quando il webhook non arriva (sempre in locale). */
  result(sessionId: string, now: Date): Promise<IdResult>;
  /** Cancella da Didit documento, selfie e volto: a noi resta solo l'esito. */
  remove(sessionId: string): Promise<void>;
}

export function realDidit(apiKey: string, workflowId: string, fetchImpl: typeof fetch = fetch): Didit {
  return {
    async createSession({ applicantId, locale, callbackUrl }) {
      const res = await fetchImpl(DIDIT_API, {
        method: 'POST',
        headers: { 'x-api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ workflow_id: workflowId, vendor_data: applicantId, callback: callbackUrl, language: locale }),
      });
      if (!res.ok) throw new Error(`Didit create session: HTTP ${res.status}`);
      const data = (await res.json()) as { session_id?: unknown; url?: unknown };
      if (typeof data.session_id !== 'string' || typeof data.url !== 'string') {
        throw new Error('Didit create session: risposta senza session_id o url');
      }
      return { sessionId: data.session_id, url: data.url };
    },
    async result(sessionId, now) {
      const res = await fetchImpl(`${DIDIT_API}${sessionId}/decision/`, { headers: { 'x-api-key': apiKey, accept: 'application/json' } });
      if (!res.ok) throw new Error(`Didit decision: HTTP ${res.status}`);
      const data = (await res.json()) as Record<string, unknown>;
      return readResult(data.status, data, now);
    },
    async remove(sessionId) {
      const res = await fetchImpl(`${DIDIT_API}${sessionId}/delete/`, { method: 'DELETE', headers: { 'x-api-key': apiKey } });
      if (!res.ok && res.status !== 404) throw new Error(`Didit delete: HTTP ${res.status}`);
    },
  };
}

/** JSON con chiavi ordinate e senza spazi (firma V2). */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export async function verifyDiditWebhook(rawBody: string, headers: Headers, secret: string, now: Date): Promise<boolean> {
  const ts = headers.get('x-timestamp');
  if (!ts || !/^\d+$/.test(ts) || !secret) return false;
  if (Math.abs(now.getTime() / 1000 - Number(ts)) > WINDOW_S) return false;

  const raw = headers.get('x-signature')?.trim().toLowerCase();
  if (raw && timingSafeEqualHex(raw, await hmacHex(secret, rawBody))) return true;

  const v2 = headers.get('x-signature-v2')?.trim().toLowerCase();
  if (v2) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      return false;
    }
    return timingSafeEqualHex(v2, await hmacHex(secret, canonicalJson(parsed)));
  }
  return false;
}

export function mapDiditStatus(s: string): IdStatus {
  switch (s) {
    case 'Approved':
      return 'approved';
    case 'Declined':
      return 'declined';
    case 'In Review':
      return 'in_review';
    case 'Expired':
    case 'Abandoned':
    case 'Kyc Expired':
      return 'expired';
    default:
      // "Not Started", "In Progress", "Awaiting User", "Resubmitted" e stati futuri
      return 'pending';
  }
}

interface IdVerification {
  status?: unknown;
  age?: unknown;
  date_of_birth?: unknown;
}

export function parseDiditWebhook(
  rawBody: string,
  _headers: Headers,
): { sessionId: string } & IdResult {
  const data = JSON.parse(rawBody) as Record<string, unknown>;
  const sessionId = data.session_id;
  if (typeof sessionId !== 'string' || !sessionId) throw new Error('Didit webhook: session_id mancante');
  if (typeof data.status !== 'string') throw new Error('Didit webhook: status mancante');

  const eventAt = toDate(data.created_at) ?? toDate(data.timestamp);
  if (!eventAt) throw new Error('Didit webhook: data evento mancante');

  return { sessionId, ...readResult(data.status, data.decision, eventAt) };
}

/** Stato, maggiore età e motivo: uguali nel webhook (dentro `decision`) e nella lettura diretta. */
function readResult(rawStatus: unknown, rawDecision: unknown, eventAt: Date): IdResult {
  const status = mapDiditStatus(String(rawStatus));
  const decision = (rawDecision ?? {}) as { id_verifications?: IdVerification[] };
  const idv = Array.isArray(decision.id_verifications) ? decision.id_verifications[0] : undefined;
  const adult = adultFrom(idv, eventAt);

  let reason: DeclineReason | null = null;
  if (status === 'declined') {
    if (adult === false) reason = 'age';
    else if (idv?.status === 'Declined') reason = 'document';
    else reason = 'other';
  }
  return { status, adult, reason, eventAt };
}

function adultFrom(idv: IdVerification | undefined, at: Date): boolean | null {
  if (!idv) return null;
  if (typeof idv.age === 'number' && Number.isFinite(idv.age)) return idv.age >= 18;
  if (typeof idv.date_of_birth === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(idv.date_of_birth)) {
    const [y, m, d] = idv.date_of_birth.split('-').map(Number) as [number, number, number];
    const eighteenth = Date.UTC(y + 18, m - 1, d);
    return at.getTime() >= eighteenth;
  }
  return null;
}

/** Secondi Unix (numero o stringa di cifre) oppure data ISO. */
function toDate(v: unknown): Date | null {
  if (typeof v === 'number' && Number.isFinite(v)) return new Date(v * 1000);
  if (typeof v === 'string' && v) {
    if (/^\d+(\.\d+)?$/.test(v)) return new Date(Number(v) * 1000);
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/** Didit finta per MOCK_EXTERNAL=1: manda alla pagina /mock-didit/ del nostro sito. */
export function mockDidit(siteUrl: string): Didit {
  return {
    async createSession() {
      const sessionId = `mock-${crypto.randomUUID()}`;
      return { sessionId, url: `${siteUrl.replace(/\/$/, '')}/mock-didit/?session=${sessionId}` };
    },
    result: async (_sessionId, now) => ({ status: 'pending', adult: null, reason: null, eventAt: now }),
    remove: async () => undefined,
  };
}
