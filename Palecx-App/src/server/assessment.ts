import { AGENTS, DETECTOR } from '../lib/agents';
import { DEADLINE_GRACE_MS, coverage, EVENT_KINDS, FRAME_NAME, frameName, LOW_COVERAGE, SILENCE_MS } from '../lib/recording';
import { cleanTyping, typingSignals } from '../lib/typing';
import type { Env } from './env-schema';
import { timingSafeEqualHex, sha256Hex } from '../lib/crypto';
import { currentApplicant, forbidden, unauthorized, type Handler } from './handlers';
import { json, readJson, sameOrigin } from './http';
import { mailTemplates } from './mail-templates';
import type { Services } from './services';
import type { Applicant, Assessment, AssessmentEvent, Grading } from './store';
import { autoScore, cleanAnswers, findTest, PASS_MARK, publicTest, questionsOf, setFor, type Question, type TestSet } from './tests-catalog';

const MAX_FRAME = 600_000;
const MAX_EVENTS = 50;
const MAX_DETAIL = 500;
/** Un agente che non risponde da più di 5 minuti si considera caduto: la prova torna in coda. */
const GRADING_TIMEOUT_MS = 5 * 60_000;
/** Un agente la sta leggendo adesso. */
export const isReading = (x: Assessment, now: Date): boolean => x.gradingState === 'reading' && now.getTime() - (x.gradingAt?.getTime() ?? 0) <= GRADING_TIMEOUT_MS;

/**
 * Prova su questo Mac (npm run demo): tutti possono fare il test e il pannello è aperto senza accesso.
 * Con le chiavi in .dev.vars usa il database vero: chi sta a questo computer vede i dati, come già vede quelle chiavi.
 * Per questo vale solo su localhost.
 */
export const isDemo = (env: Env): boolean => env.mock && env.DEMO === '1' && env.PUBLIC_SITE_URL.startsWith('http://localhost:');

export const isAdmin = (a: Applicant, env: Env): boolean =>
  a.emailVerifiedAt !== null && (env.ADMIN_EMAILS ?? '').toLowerCase().split(',').some((e) => e.trim() === a.email.toLowerCase());

/** Finché ASSESSMENT_OPEN non è 1 il test lo fanno solo gli admin (l'avvocato non ha ancora dato l'ok). */
const testsFor = (a: Applicant, env: Env) =>
  a.idStatus === 'approved' && (isDemo(env) || isAdmin(a, env) || env.ASSESSMENT_OPEN === '1') ? setFor(a) : undefined;

const deadline = (x: Assessment) => x.startedAt.getTime() + (findTest(x.testKey)?.test.minutes ?? 0) * 60_000 + DEADLINE_GRACE_MS;

export type Status = 'live' | 'interrupted' | 'sent' | 'pass' | 'fail';
/** Una prova è viva solo finché arrivano i battiti: niente pausa e niente ripresa. */
export function statusOf(x: Assessment, now: Date): Status {
  if (x.submittedAt) return x.result ?? 'sent';
  const silent = now.getTime() - (x.lastBeatAt ?? x.startedAt).getTime() > SILENCE_MS;
  return x.interruptedAt || silent || now.getTime() > deadline(x) ? 'interrupted' : 'live';
}

/** Le versioni mai viste da questa persona, contando anche le prove cancellate. */
const unseen = (set: TestSet, a: Applicant, mine: Assessment[]) => set.versions.filter((v) => !a.seenTests.includes(v.key) && !mine.some((x) => x.testKey === v.key));

/** Quello che serve alla pagina del test: a che punto è, e quante prove con domande nuove restano. */
export const handleAssessment: Handler = async (req, svc, env, now) => {
  const a = await currentApplicant(req, svc, env, now);
  if (!a) return unauthorized();
  if (a.idStatus !== 'approved') return json({ state: 'verify' });
  const set = testsFor(a, env);
  if (!set) return json({ state: 'closed' });
  const mine = await svc.store.assessmentsOf(a.id);
  const sent = mine.find((x) => x.submittedAt);
  const left = unseen(set, a, mine).length;
  const state = sent ? statusOf(sent, now) : left ? 'ready' : 'used_up';
  return json({ state, left, reason: sent?.reason ?? null, agent: AGENTS[a.field].name, about: set.about, lang: set.lang, minutes: set.versions[0]!.minutes });
};

export const handleAssessmentStart: Handler = async (req, svc, env, now) => {
  if (!sameOrigin(req, env.PUBLIC_SITE_URL)) return forbidden();
  const a = await currentApplicant(req, svc, env, now);
  if (!a) return unauthorized();
  const set = testsFor(a, env);
  if (!set) return json({ error: 'closed' }, 403);
  if ((await readJson(req))?.consentRecording !== true) return json({ error: 'consent' }, 400);
  const mine = await svc.store.assessmentsOf(a.id);
  if (mine.some((x) => x.submittedAt)) return json({ error: 'closed' }, 409);
  // Chi ricomincia chiude la prova che aveva aperta (altra scheda, pagina ricaricata) e ne riceve una mai vista.
  for (const x of mine) {
    if (!x.interruptedAt) await svc.store.updateAssessment(x.id, { interruptedAt: now, interruptedBy: statusOf(x, now) === 'live' ? 'replaced' : 'silence' }, true);
  }
  const versions = unseen(set, a, mine);
  const test = versions[crypto.getRandomValues(new Uint32Array(1))[0]! % (versions.length || 1)];
  if (!test) return json({ error: 'closed' }, 409);
  const x = await svc.store.startAssessment(a.id, test.key, now);
  await svc.store.touchApplicant(a.id, now);
  return json({ id: x.id, test: publicTest(test, set.lang) });
};

/** La prova viva di chi chiama, oppure la risposta d'errore. */
async function liveAssessment(req: Request, svc: Services, env: Env, now: Date): Promise<Assessment | Response> {
  if (!sameOrigin(req, env.PUBLIC_SITE_URL)) return forbidden();
  const a = await currentApplicant(req, svc, env, now);
  if (!a) return unauthorized();
  const id = new URL(req.url).searchParams.get('id');
  const x = (await svc.store.assessmentsOf(a.id)).find((y) => y.id === id);
  if (x && statusOf(x, now) === 'live') return x;
  if (x && !x.submittedAt) await svc.store.updateAssessment(x.id, { interruptedAt: now, interruptedBy: 'silence' }, true);
  return json({ error: 'closed' }, 409);
}

const isWebp = (b: ArrayBuffer) => {
  const s = String.fromCharCode(...new Uint8Array(b.slice(0, 12)));
  return s.startsWith('RIFF') && s.endsWith('WEBP');
};

const parse = (raw: unknown): unknown => {
  try {
    return JSON.parse(typeof raw === 'string' ? raw : 'null');
  } catch {
    return null;
  }
};

function cleanEvents(list: unknown, now: Date): AssessmentEvent[] | null {
  if (!Array.isArray(list) || list.length > MAX_EVENTS) return null;
  const out: AssessmentEvent[] = [];
  for (const e of list as { kind?: unknown; agoMs?: unknown; detail?: unknown }[]) {
    if (!EVENT_KINDS.some((k) => k === e?.kind) || typeof e.agoMs !== 'number' || !(e.agoMs >= 0) || e.agoMs > 2 * 60 * 60_000) return null;
    out.push({ kind: e.kind as string, at: new Date(now.getTime() - e.agoMs), detail: typeof e.detail === 'string' ? e.detail.slice(0, MAX_DETAIL) : null });
  }
  return out;
}

/** Un battito ogni 5 secondi: le due foto, quello che è successo e le risposte così come sono adesso. */
export const handleBeat: Handler = async (req, svc, env, now) => {
  const x = await liveAssessment(req, svc, env, now);
  if (x instanceof Response) return x;
  const { test } = findTest(x.testKey)!;
  if (Number(req.headers.get('content-length') ?? 0) > 2 * MAX_FRAME + 200_000) return json({ error: 'size' }, 413);
  const form = await req.formData().catch(() => null);
  const events = form && cleanEvents(parse(form.get('events')), now);
  const answers = form && cleanAnswers(test, parse(form.get('answers')));
  if (!form || !events || !answers) return json({ error: 'body' }, 400);

  const frames: [string, ArrayBuffer][] = [];
  for (const source of ['screen', 'camera'] as const) {
    const file = form.get(source);
    if (!(file instanceof File)) continue;
    const bytes = await file.arrayBuffer();
    if (bytes.byteLength > MAX_FRAME || !isWebp(bytes)) return json({ error: 'frame' }, 400);
    frames.push([frameName(now.getTime() - x.startedAt.getTime(), source), bytes]);
  }
  const typing = cleanTyping(parse(form.get('typing')), questionsOf(test).map((q) => q.id));
  await Promise.all([
    ...frames.map(([name, bytes]) => svc.store.putFrame(x.id, name, bytes)),
    events.length ? svc.store.addEvents(x.id, events) : undefined,
    svc.store.updateAssessment(x.id, { answers, typing, lastBeatAt: now }, true),
  ]);
  return json({ ok: true });
};

/** Condivisione fermata o pagina chiusa: la prova finisce qui. Arriva anche con sendBeacon. */
export const handleInterrupt: Handler = async (req, svc, env, now) => {
  const x = await liveAssessment(req, svc, env, now);
  if (x instanceof Response) return x;
  const by = new URL(req.url).searchParams.get('by');
  await svc.store.updateAssessment(x.id, { interruptedAt: now, interruptedBy: by === 'screen' || by === 'camera' ? by : 'page' }, true);
  return json({ ok: true });
};

export const handleSubmit: Handler = async (req, svc, env, now) => {
  const x = await liveAssessment(req, svc, env, now);
  if (x instanceof Response) return x;
  const { test } = findTest(x.testKey)!;
  const body = await readJson(req);
  const answers = cleanAnswers(test, body?.answers);
  if (!answers) return json({ error: 'body' }, 400);
  await svc.store.updateAssessment(
    x.id,
    {
      answers,
      typing: cleanTyping(body?.typing, questionsOf(test).map((q) => q.id)),
      autoScore: autoScore(test, answers),
      coverage: coverage(await svc.store.listFrames(x.id), now.getTime() - x.startedAt.getTime()),
      submittedAt: now,
      gradingState: 'queued',
    },
    true,
  );
  return json({ ok: true });
};

// ---------- agenti ----------

async function isRunner(req: Request, env: Env): Promise<boolean> {
  const given = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  return Boolean(env.AGENT_SECRET && given) && timingSafeEqualHex(await sha256Hex(given), await sha256Hex(env.AGENT_SECRET!));
}

/** "8: cita il paragrafo" → 8 punti, "cita il paragrafo". */
const criteria = (q: Question) => (q.guide ?? []).map((g) => ({ max: Number.parseInt(g, 10), text: g.replace(/^\d+:\s*/, '') }));

/** Il prossimo lavoro per scripts/agents.mjs: la prova consegnata da più tempo, senza nome né email dello studente. */
export const handleNextJob: Handler = async (req, svc, env, now) => {
  if (!(await isRunner(req, env))) return unauthorized();
  const waiting = (await svc.store.listAssessments())
    .filter((x) => x.gradingState === 'queued' || (x.gradingState === 'reading' && !isReading(x, now)))
    .sort((a, b) => a.submittedAt!.getTime() - b.submittedAt!.getTime());
  const x = waiting[0];
  if (!x) return json({ job: null });
  const person = (await svc.store.getApplicant(x.applicantId))!;
  const { test, set } = findTest(x.testKey)!;
  await svc.store.updateAssessment(x.id, { gradingState: 'reading', gradingAt: now });
  return json({
    job: {
      id: x.id,
      agent: AGENTS[person.field],
      detector: DETECTOR,
      subject: set.about.en,
      studentLocale: person.locale,
      tasks: test.tasks.map((task) => ({
        title: task.title,
        material: task.material,
        choices: task.questions.filter((q) => q.options).map((q) => ({
          prompt: q.prompt,
          given: q.options!.find((o) => o.id === x.answers[q.id])?.label ?? null,
          right: q.options!.find((o) => o.id === q.correct)!.label,
        })),
        open: task.questions.filter((q) => !q.options).map((q) => ({
          id: q.id,
          prompt: q.prompt,
          criteria: criteria(q),
          model: q.model,
          answer: x.answers[q.id] ?? '',
          typing: x.typing[q.id] ?? null,
          signals: x.recordingDeletedAt ? [] : typingSignals(x.answers[q.id] ?? '', x.typing[q.id]),
        })),
      })),
    },
  });
};

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Il giudizio degli agenti. I punti si ricontano qui: un agente non può dare più del massimo di un criterio. */
export const handleVerdict: Handler = async (req, svc, env, now) => {
  if (!(await isRunner(req, env))) return unauthorized();
  const body = (await readJson(req)) ?? {};
  const x = typeof body.id === 'string' ? await svc.store.getAssessment(body.id) : null;
  if (!x || x.gradingState !== 'reading') return json({ error: 'not_waiting' }, 409);
  if (body.failed === true) {
    await svc.store.updateAssessment(x.id, { gradingState: 'failed', gradingAt: now });
    return json({ ok: true });
  }
  const { test } = findTest(x.testKey)!;
  const person = (await svc.store.getApplicant(x.applicantId))!;
  const given = (body.questions ?? {}) as Record<string, { awarded?: unknown; why?: unknown }[]>;
  const open = questionsOf(test).filter((q) => !q.options);
  const summary = text(body.summary, 1500);
  // Un giudizio a metà non boccia nessuno: vale come non dato.
  if (!summary || !open.every((q) => criteria(q).every((_, i) => Number.isFinite(given[q.id]?.[i]?.awarded)))) {
    await svc.store.updateAssessment(x.id, { gradingState: 'failed', gradingAt: now });
    return json({ error: 'incomplete' }, 400);
  }
  const questions = open.map((q) => ({
      id: q.id,
      criteria: criteria(q).map((c, i) => {
        const g = given[q.id]?.[i];
        const awarded = x.answers[q.id]?.trim() ? Math.min(c.max, Math.max(0, Math.round(g!.awarded as number))) : 0;
        return { ...c, awarded, why: text(g!.why, 400) };
      }),
    }));
  const risk = body.risk === 'medium' || body.risk === 'high' ? body.risk : 'low';
  const total = (x.autoScore ?? 0) + questions.reduce((n, q) => n + q.criteria.reduce((m, c) => m + c.awarded, 0), 0);
  const grading: Grading = {
    agent: AGENTS[person.field].name,
    at: now.toISOString(),
    questions,
    total,
    summary,
    detector: { agent: DETECTOR.name, risk, reasons: (Array.isArray(body.reasons) ? body.reasons : []).map((r) => text(r, 300)).filter(Boolean).slice(0, 6) },
  };
  await svc.store.updateAssessment(x.id, { gradingState: 'done', gradingAt: now, grading });

  // Per ora decidono gli agenti. Con gli studenti veri (ASSESSMENT_OPEN=1) il loro è solo un parere: GDPR art. 22.
  // Un sospetto (testo da AI, registrazione con troppi buchi) non boccia nessuno: chi avrebbe passato aspetta una persona.
  // E se una persona ha già deciso, la sua decisione resta.
  const suspicious = total >= PASS_MARK && (risk === 'high' || (x.coverage ?? 0) < LOW_COVERAGE);
  if (env.ASSESSMENT_OPEN !== '1' && !suspicious && !byTeam(x)) {
    await decide(svc, x, { result: total >= PASS_MARK ? 'pass' : 'fail', reason: summary, reviewedBy: grading.agent }, now);
  }
  return json({ ok: true, total });
};

/** L'esito l'ha dato una persona del team, non un agente. */
export const byTeam = (x: Assessment): boolean => x.reviewedBy !== null && !Object.values(AGENTS).some((a) => a.name === x.reviewedBy);

/** Segna l'esito e lo manda allo studente. Dice se l'email è partita. */
async function decide(svc: Services, x: Assessment, d: { result: 'pass' | 'fail'; reason: string; reviewedBy: string }, now: Date): Promise<boolean> {
  await svc.store.updateAssessment(x.id, { ...d, reviewedAt: now });
  const student = (await svc.store.getApplicant(x.applicantId))!;
  try {
    await svc.mail.send({ to: student.email, ...mailTemplates.result(student.locale, { firstName: student.firstName, ...d }) });
    return true;
  } catch (err) {
    console.error('result mail', err instanceof Error ? err.message : err);
    return false;
  }
}

// ---------- pannello ----------

/** Solo per il pannello: l'email di chi guarda, o null se non è del team. */
export async function currentAdmin(req: Request, svc: Services, env: Env, now: Date): Promise<string | null> {
  if (isDemo(env)) return 'PALECX team';
  const a = await currentApplicant(req, svc, env, now);
  return a && isAdmin(a, env) ? a.email : null;
}

const notFound = () => json({ error: 'not_found' }, 404);

export const handleFrame: Handler = async (req, svc, env, now) => {
  if (!(await currentAdmin(req, svc, env, now))) return notFound();
  const q = new URL(req.url).searchParams;
  const id = q.get('id') ?? '';
  const name = q.get('name') ?? '';
  if (!/^[0-9a-f-]{36}$/.test(id) || !FRAME_NAME.test(name)) return notFound();
  const bytes = await svc.store.getFrame(id, name);
  if (!bytes) return notFound();
  return new Response(bytes, { headers: { 'content-type': 'image/webp', 'cache-control': 'private, max-age=600', 'x-content-type-options': 'nosniff' } });
};

/** L'esito dato da una persona del team: vince su quello degli agenti. */
export const handleReview: Handler = async (req, svc, env, now) => {
  if (!sameOrigin(req, env.PUBLIC_SITE_URL)) return forbidden();
  const admin = await currentAdmin(req, svc, env, now);
  if (!admin) return notFound();
  const body = (await readJson(req)) ?? {};
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
  if (typeof body.id !== 'string' || (body.result !== 'pass' && body.result !== 'fail') || !reason || reason.length > 2000) {
    return json({ error: 'body' }, 400);
  }
  const x = await svc.store.getAssessment(body.id);
  if (!x?.submittedAt) return notFound();
  return json({ ok: true, mailed: await decide(svc, x, { result: body.result, reason, reviewedBy: admin }, now) });
};

/** Rimette una prova in coda per gli agenti (dopo un errore, o per un secondo parere). */
export const handleRegrade: Handler = async (req, svc, env, now) => {
  if (!sameOrigin(req, env.PUBLIC_SITE_URL)) return forbidden();
  if (!(await currentAdmin(req, svc, env, now))) return notFound();
  const id = (await readJson(req))?.id;
  const x = typeof id === 'string' ? await svc.store.getAssessment(id) : null;
  if (!x?.submittedAt) return notFound();
  await svc.store.updateAssessment(x.id, { gradingState: 'queued', gradingAt: now, grading: x.grading && { ...x.grading, at: x.grading.at ?? x.gradingAt?.toISOString() } });
  return json({ ok: true });
};

/** Cancella prova e registrazione: consenso ritirato, o guasto e test da rifare. */
export const handleDeleteAssessment: Handler = async (req, svc, env, now) => {
  if (!sameOrigin(req, env.PUBLIC_SITE_URL)) return forbidden();
  if (!(await currentAdmin(req, svc, env, now))) return notFound();
  const id = (await readJson(req))?.id;
  if (typeof id !== 'string' || !(await svc.store.getAssessment(id))) return notFound();
  await svc.store.deleteAssessment(id, now);
  return json({ ok: true });
};
