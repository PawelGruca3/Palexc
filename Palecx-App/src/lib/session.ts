import { hmacHex, timingSafeEqualHex } from './crypto';

export const SESSION_COOKIE = 'px_s';
export const SESSION_MAX_AGE_S = 30 * 24 * 60 * 60;

/** Cookie di sessione: "<id>.<emesso in secondi>.<hmac>". */
export async function signSession(applicantId: string, secret: string, issuedAt: Date): Promise<string> {
  const payload = `${applicantId}.${Math.floor(issuedAt.getTime() / 1000)}`;
  return `${payload}.${await hmacHex(secret, payload)}`;
}

/** L'id dell'iscritto, oppure null se la firma è sbagliata o la sessione ha più di 30 giorni. */
export async function readSession(cookie: string | undefined, secret: string, now: Date): Promise<string | null> {
  if (!cookie) return null;
  const parts = cookie.split('.');
  if (parts.length !== 3) return null;
  const [id, issued, mac] = parts as [string, string, string];
  if (!id || !/^\d+$/.test(issued)) return null;
  const expected = await hmacHex(secret, `${id}.${issued}`);
  if (!timingSafeEqualHex(mac, expected)) return null;
  const ageS = now.getTime() / 1000 - Number(issued);
  if (ageS < -300 || ageS > SESSION_MAX_AGE_S) return null;
  return id;
}
