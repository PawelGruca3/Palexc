import { pathFor } from '../i18n/routes';
import { DEFAULT_LOCALE, isLocale, type Locale } from '../i18n/locales';
import { tierOf } from '../lib/catalog';
import { hashPassword, randomToken, sha256Hex, timingSafeEqualHex } from '../lib/crypto';
import { makeReferralCode } from '../lib/referral';
import { SESSION_COOKIE, readSession, signSession } from '../lib/session';
import { parseSignup } from '../lib/validation';
import { parseDiditWebhook, verifyDiditWebhook } from './didit';
import type { Env } from './env-schema';
import { clearSessionCookie, clientIp, json, readCookie, readJson, sameOrigin, sessionCookie } from './http';
import { mailTemplates } from './mail-templates';
import type { Services } from './services';
import { MAX_ID_ATTEMPTS, TOKEN_TTL_MS, type Applicant, type IdResult, type IdStatus } from './store';

export type Handler = (req: Request, svc: Services, env: Env, now: Date) => Promise<Response>;

export const forbidden = () => json({ error: 'origin' }, 403);
export const unauthorized = () => json({ error: 'session' }, 401);

async function captchaOk(body: Record<string, unknown>, req: Request, svc: Services): Promise<boolean> {
  const token = body.turnstileToken;
  return typeof token === 'string' && token !== '' && (await svc.turnstile(token, clientIp(req)));
}

async function sendConfirmation(svc: Services, env: Env, a: Applicant, now: Date): Promise<void> {
  const token = randomToken();
  await svc.store.createEmailToken(a.id, await sha256Hex(token), new Date(now.getTime() + TOKEN_TTL_MS));
  const link = `${env.PUBLIC_SITE_URL.replace(/\/$/, '')}${pathFor('confirm', a.locale)}?token=${token}`;
  const mail = mailTemplates.verify(a.locale, { firstName: a.firstName, link });
  await svc.mail.send({ to: a.email, ...mail });
}

export async function currentApplicant(req: Request, svc: Services, env: Env, now: Date): Promise<Applicant | null> {
  const id = await readSession(readCookie(req, SESSION_COOKIE), env.SESSION_SECRET, now);
  return id ? svc.store.getApplicant(id) : null;
}

/** Con la posta finta l'email non parte: la pagina indica dove leggerla. */
const sentReply = (env: Env) => json(env.mock ? { ok: true, inbox: '/mock-mail/' } : { ok: true });

export const handleSignup: Handler = async (req, svc, env, now) => {
  if (!sameOrigin(req, env.PUBLIC_SITE_URL)) return forbidden();
  const body = await readJson(req);
  if (!body) return json({ error: 'body' }, 400);
  if (!(await captchaOk(body, req, svc))) return json({ error: 'captcha' }, 400);
  const parsed = parseSignup(body);
  if (!parsed.ok) return json({ errors: parsed.errors }, 400);
  const d = parsed.data;

  // Si calcola sempre, anche se l'email è già nota: così la risposta non ci mette meno tempo e non rivela chi c'è già.
  // La password si sceglie solo iscrivendosi la prima volta: chi riscrive un'email già nota non può cambiarla
  // (sarebbe un modo per prendere l'account di un altro). Un cambio password avrà il suo passaggio, con l'email.
  const passwordHash = await hashPassword(d.password);

  const existing = await svc.store.findApplicantByEmail(d.email);
  if (existing) {
    // Stessa risposta di un'iscrizione nuova: dall'esterno non si capisce se l'email c'era già.
    await svc.store.touchApplicant(existing.id, now);
    await sendConfirmation(svc, env, existing, now);
    return sentReply(env);
  }

  const inviter = d.ref ? await svc.store.findApplicantByReferral(d.ref) : null;
  let applicant: Applicant | null = null;
  for (let attempt = 0; !applicant; attempt++) {
    const referralCode = makeReferralCode();
    if (attempt < 4 && (await svc.store.findApplicantByReferral(referralCode))) continue;
    applicant = await svc.store.insertApplicant({
      email: d.email,
      firstName: d.firstName,
      lastName: d.lastName,
      country: d.country,
      university: d.university,
      program: d.program,
      field: d.field,
      level: d.level,
      tier: tierOf(d.level),
      languages: d.languages,
      hoursPerWeek: d.hoursPerWeek,
      workStatus: d.workStatus,
      locale: d.locale,
      referralCode,
      referredBy: inviter ? inviter.referralCode : null,
      createdAt: now,
    }, passwordHash);
  }
  await sendConfirmation(svc, env, applicant, now);
  return sentReply(env);
};

const VERIFYING: IdStatus[] = ['pending', 'in_review', 'approved'];

export const handleVerifyEmail: Handler = async (req, svc, env, now) => {
  if (!sameOrigin(req, env.PUBLIC_SITE_URL)) return forbidden();
  const body = (await readJson(req)) ?? {};
  const locale: Locale = typeof body.locale === 'string' && isLocale(body.locale) ? body.locale : DEFAULT_LOCALE;
  const expired = () => json({ next: `${pathFor('join', locale)}?link=expired` }, 410);
  if (typeof body.token !== 'string' || !body.token || body.token.length > 200) return expired();

  const result = await svc.store.useEmailToken(await sha256Hex(body.token), now);
  if ('error' in result) return expired();
  const a = await svc.store.getApplicant(result.applicantId);
  if (!a) return expired();

  await svc.store.markEmailVerified(a.id, now);
  const next = VERIFYING.includes(a.idStatus) ? pathFor('done', a.locale) : pathFor('verify', a.locale);
  const cookie = sessionCookie(await signSession(a.id, env.SESSION_SECRET, now), env.PUBLIC_SITE_URL);
  return json({ next }, 200, { 'set-cookie': cookie });
};

const CAN_START: IdStatus[] = ['not_started', 'declined', 'expired', 'pending'];

export const handleIdStart: Handler = async (req, svc, env, now) => {
  if (!sameOrigin(req, env.PUBLIC_SITE_URL)) return forbidden();
  const a = await currentApplicant(req, svc, env, now);
  if (!a) return unauthorized();
  if (!a.emailVerifiedAt) return json({ error: 'email' }, 403);
  const body = (await readJson(req)) ?? {};
  if (body.consentBiometric !== true) return json({ error: 'consent' }, 400);
  if (!CAN_START.includes(a.idStatus) || a.idDeclineReason === 'age') return json({ error: 'status' }, 409);
  // Una sessione "pending" non finita si riprende (Didit restituisce la stessa); una nuova conta come tentativo.
  if (a.idStatus !== 'pending' && a.idAttempts >= MAX_ID_ATTEMPTS) return json({ error: 'attempts' }, 409);

  const callbackUrl = `${env.PUBLIC_SITE_URL.replace(/\/$/, '')}${pathFor('done', a.locale)}`;
  const session = await svc.didit.createSession({ applicantId: a.id, locale: a.locale, callbackUrl });
  if (session.sessionId !== a.idSessionId) {
    if (a.idAttempts >= MAX_ID_ATTEMPTS) return json({ error: 'attempts' }, 409);
    await svc.store.startIdSession(a.id, session.sessionId);
  }
  await svc.store.setBiometricConsent(a.id, now);
  return json({ url: session.url });
};

/** Salva l'esito e, se è definitivo, fa cancellare a Didit documento e selfie. */
async function settleId(svc: Services, sessionId: string, result: IdResult) {
  const outcome = await svc.store.applyIdResult(sessionId, result);
  if (outcome === 'updated' && (result.status === 'approved' || result.status === 'declined')) {
    await svc.didit.remove(sessionId).catch((err: unknown) => console.error('didit delete', err instanceof Error ? err.message : err));
  }
  return outcome;
}

export const handleDiditWebhook: Handler = async (req, svc, env, now) => {
  const raw = await req.text();
  const secret = env.DIDIT_WEBHOOK_SECRET ?? '';
  if (!(await verifyDiditWebhook(raw, req.headers, secret, now))) return json({ error: 'signature' }, 401);
  try {
    const { sessionId, ...result } = parseDiditWebhook(raw, req.headers);
    return json({ ok: true, outcome: await settleId(svc, sessionId, result) });
  } catch (err) {
    // Firma valida ma contenuto che non capiamo: 200 così Didit non riprova all'infinito.
    console.warn('didit webhook non letto', err instanceof Error ? err.message : err);
    return json({ ok: true, outcome: 'unreadable' });
  }
};

export const handleMe: Handler = async (req, svc, env, now) => {
  let a = await currentApplicant(req, svc, env, now);
  if (!a) return unauthorized();
  if (a.idSessionId && (a.idStatus === 'pending' || a.idStatus === 'in_review')) {
    // Chi aspetta l'esito lo chiede ogni 10 secondi: se il webhook non è arrivato lo leggiamo da Didit.
    const result = await svc.didit.result(a.idSessionId, now).catch(() => null);
    if (result && result.status !== a.idStatus && result.status !== 'pending') {
      await settleId(svc, a.idSessionId, result);
      a = (await svc.store.getApplicant(a.id))!;
    }
  }
  const approved = a.idStatus === 'approved';
  return json({
    firstName: a.firstName,
    lastName: a.lastName,
    field: a.field,
    level: a.level,
    idStatus: a.idStatus,
    idAttempts: a.idAttempts,
    declineReason: a.idDeclineReason,
    referralCode: approved ? a.referralCode : null,
    verifiedReferrals: approved ? await svc.store.countVerifiedReferrals(a.referralCode) : 0,
    locale: a.locale,
  });
};

/** Esce: il cookie di sessione viene tolto e il sito principale riprende. */
export const handleLogout: Handler = async (req, _svc, env) => {
  if (!sameOrigin(req, env.PUBLIC_SITE_URL)) return forbidden();
  return json({ ok: true }, 200, { 'set-cookie': clearSessionCookie(env.PUBLIC_SITE_URL) });
};

export const handleCleanup: Handler = async (req, svc, env, now) => {
  const auth = req.headers.get('authorization') ?? '';
  const secret = env.CRON_SECRET;
  const given = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!secret || !given || !timingSafeEqualHex(await sha256Hex(given), await sha256Hex(secret))) {
    return json({ error: 'auth' }, 401);
  }
  return json(await svc.store.cleanup(now));
};

/** Solo con MOCK_EXTERNAL=1: posta finta e finto esito Didit per i test end-to-end. */
export async function handleTestAction(req: Request, svc: Services, env: Env, now: Date, action: string): Promise<Response> {
  const notFound = () => json({ error: 'not_found' }, 404);
  if (!env.mock) return notFound();
  if (action === 'login' && req.method === 'GET') {
    // Entra come una persona già verificata: per i test e per provare l'app a mano.
    const email = new URL(req.url).searchParams.get('email') ?? 'boss@palecx.example';
    let a = await svc.store.findApplicantByEmail(email);
    if (!a) {
      a = await svc.store.insertApplicant({
        email, firstName: 'Ada', lastName: 'Rossi', country: 'DE', university: 'Freie Universität Berlin', program: 'Rechtswissenschaft', field: 'law', level: 'master', tier: 'student',
        languages: [{ code: 'de', level: 'native' }], hoursPerWeek: 10, workStatus: 'eu', locale: 'en', referralCode: makeReferralCode(), referredBy: null, createdAt: now,
      });
      await svc.store.markEmailVerified(a.id, now);
      await svc.store.startIdSession(a.id, `login-${a.id}`);
      await svc.store.applyIdResult(`login-${a.id}`, { status: 'approved', adult: true, reason: null, eventAt: now });
    }
    const cookie = sessionCookie(await signSession(a.id, env.SESSION_SECRET, now), env.PUBLIC_SITE_URL);
    return new Response(null, { status: 302, headers: { location: pathFor('done', 'en'), 'set-cookie': cookie } });
  }
  if (action === 'mail' && req.method === 'GET') return json({ mails: svc.sentMail.slice(-20) });
  if (action === 'didit' && req.method === 'POST') {
    const body = (await readJson(req)) ?? {};
    const status = body.status;
    let me = await currentApplicant(req, svc, env, now);
    if (typeof body.sessionId !== 'string' && me) {
      // Persone finte (scripts/people.mjs): la verifica si segna qui, senza aprirne una vera su Didit.
      body.sessionId = `fake-${crypto.randomUUID()}`;
      await svc.store.startIdSession(me.id, body.sessionId as string);
    }
    if (typeof body.sessionId !== 'string' || (status !== 'approved' && status !== 'declined' && status !== 'in_review')) {
      return json({ error: 'body' }, 400);
    }
    const adult = typeof body.adult === 'boolean' ? body.adult : null;
    const reason = status === 'declined' ? (adult === false ? 'age' : 'document') : null;
    const outcome = await svc.store.applyIdResult(body.sessionId, { status, adult, reason, eventAt: now });
    me = await currentApplicant(req, svc, env, now);
    return json({ outcome, next: pathFor('done', me?.locale ?? DEFAULT_LOCALE) });
  }
  return notFound();
}
