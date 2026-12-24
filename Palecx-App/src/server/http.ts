import { SESSION_COOKIE, SESSION_MAX_AGE_S } from '../lib/session';

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

/** Le richieste dal nostro sito portano sempre l'header Origin; senza, o diverso, si rifiuta. */
export function sameOrigin(req: Request, siteUrl: string): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try {
    return origin === new URL(siteUrl).origin;
  } catch {
    return false;
  }
}

export function clientIp(req: Request): string | null {
  return req.headers.get('cf-connecting-ip');
}

export function sessionCookie(value: string, siteUrl: string): string {
  const secure = siteUrl.startsWith('http://localhost') ? '' : '; Secure';
  return `${SESSION_COOKIE}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MAX_AGE_S}${secure}`;
}

export function clearSessionCookie(siteUrl: string): string {
  const secure = siteUrl.startsWith('http://localhost') ? '' : '; Secure';
  return `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`;
}

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.get('cookie');
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return undefined;
}

/** Corpo JSON come oggetto; `undefined` se non è JSON o non è un oggetto. */
export async function readJson(req: Request): Promise<Record<string, unknown> | undefined> {
  try {
    const data: unknown = await req.json();
    return data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}
