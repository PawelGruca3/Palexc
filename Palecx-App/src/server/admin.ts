import { t } from '../i18n';
import { AGENTS } from '../lib/agents';
import { FIELDS, type Field } from '../lib/catalog';
import { byTeam, currentAdmin, isReading, statusOf } from './assessment';
import { clock, FRAME_NAME, frameName, LOW_COVERAGE } from '../lib/recording';
import { typingSignals } from '../lib/typing';
import { getEnv } from './env';
import { makeServices, type Services } from './services';
import type { Applicant, Assessment, AssessmentEvent } from './store';
import { findTest, PASS_MARK, questionsOf } from './tests-catalog';


export interface AdminCtx {
  /** Gli agenti danno l'esito dei casi chiari; con gli studenti veri danno solo un parere (vedi handleVerdict). */
  agentsDecide: boolean;
  admin: string;
  svc: Services;
  now: Date;
  people: Applicant[];
  tests: Assessment[];
}

/** Quello che serve a ogni pagina del pannello: null = non è un admin, e la pagina risponde 404 come se non esistesse. */
export async function adminPage(request: Request): Promise<AdminCtx | null> {
  const env = getEnv();
  const svc = makeServices(env);
  const now = new Date();
  const admin = await currentAdmin(request, svc, env, now);
  if (!admin) return null;
  const [people, tests] = await Promise.all([svc.store.listApplicants(), svc.store.listAssessments()]);
  return { admin, svc, now, people, tests, agentsDecide: env.ASSESSMENT_OPEN !== '1' };
}

export const m = t('en');

export const ENDED_BY = { screen: 'Stopped sharing the screen', camera: 'Turned the camera off', page: 'Closed or reloaded the page', replaced: 'Opened the test again', silence: 'No signal for 90 seconds' };
export const ID_STATUS = { not_started: 'Not started', pending: 'Started', in_review: 'In review', approved: 'Verified', declined: 'Declined', expired: 'Expired' };

export const nameOf = (p: Applicant) => `${p.firstName} ${p.lastName}`;
/** Le prime lettere di nome e cognome; quello che non è una lettera si salta. */
export const initialsOf = (p: Applicant) => [p.firstName, p.lastName].map((n) => /\p{L}/u.exec(n)?.[0] ?? '').join('').toUpperCase();
export const when = (d: Date) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Berlin' }).format(d);

export const dayOf = (d: Date) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Berlin' }).format(d);

/** Quanto tempo fa, in parole. */
export function ago(d: Date, now: Date): string {
  const min = Math.floor(Math.max(0, now.getTime() - d.getTime()) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 48 * 60) return `${Math.floor(min / 60)} h ago`;
  return `${Math.floor(min / 1440)} days ago`;
}

/** L'indirizzo di una foto per il pannello. */
export const frameUrl = (id: string, name: string) => `/api/admin/frame?id=${id}&name=${name}`;
/** Le ultime due foto: hanno il nome dell'ultimo battito, quindi non serve elencarle. */
export const lastFrames = (x: Assessment) => {
  if (!x.lastBeatAt || x.recordingDeletedAt) return null;
  const ms = x.lastBeatAt.getTime() - x.startedAt.getTime();
  return { screen: frameUrl(x.id, frameName(ms, 'screen')), camera: frameUrl(x.id, frameName(ms, 'camera')) };
};

/** Dove si trova una persona: è quello che dicono la mappa, l'elenco e la prima pagina. */
export type Phase = 'identity' | 'ready' | 'live' | 'queued' | 'reading' | 'you' | 'pass' | 'fail' | 'interrupted';
const LABEL: Record<Phase, string> = {
  identity: 'Identity', ready: 'No test yet', live: 'Live now', interrupted: 'Interrupted', queued: 'Waiting for the agents', reading: 'Agents reading', you: 'Needs you', pass: 'Passed', fail: 'Not passed',
};
/** Il segno di ogni stato (admin.css, `.is-…`): `now` è in corso, `off` si è fermato. */
export type Tone = 'pass' | 'you' | 'fail' | 'now' | 'off';
export const TONE: Record<Phase, Tone> = { pass: 'pass', you: 'you', fail: 'fail', reading: 'now', queued: 'now', live: 'now', interrupted: 'off', ready: 'off', identity: 'off' };

/** Prima chi è dagli agenti: può esserci per una seconda lettura, con un esito già dato. */
function phaseOfTest(x: Assessment, now: Date): Phase {
  if (x.submittedAt && (x.gradingState === 'queued' || x.gradingState === 'reading')) return isReading(x, now) ? 'reading' : 'queued';
  const status = statusOf(x, now);
  return status === 'sent' ? 'you' : status;
}
export const phaseOf = (p: Applicant, x: Assessment | undefined, now: Date): Phase => (p.idStatus !== 'approved' ? 'identity' : x ? phaseOfTest(x, now) : 'ready');

/** Quando è finita davvero: chi sparisce ha finito all'ultimo segnale, non quando ce ne siamo accorti. */
export const endOf = (x: Assessment): Date => x.submittedAt ?? (x.interruptedBy === 'silence' ? null : x.interruptedAt) ?? x.lastBeatAt ?? x.startedAt;

/** Quando è arrivato il giudizio: `gradingAt` si sposta a ogni nuova lettura. */
const judgedAt = (x: Assessment): Date | null => (x.grading?.at ? new Date(x.grading.at) : x.gradingAt);

/** In coda da più di tre minuti e nessuno legge: scripts/agents.mjs non sta girando. */
export function stuck(tests: Assessment[], now: Date): number {
  const queued = tests.filter((x) => x.submittedAt && phaseOfTest(x, now) === 'queued');
  const late = queued.some((x) => now.getTime() - Math.max(x.submittedAt!.getTime(), x.gradingAt?.getTime() ?? 0) > 3 * 60_000);
  return late && !tests.some((x) => isReading(x, now)) ? queued.length : 0;
}

/** Quello che si dice di una prova in una riga. */
export function summary(x: Assessment, now: Date) {
  const test = findTest(x.testKey)?.test;
  const phase = phaseOfTest(x, now);
  return {
    phase,
    label: LABEL[phase],
    answered: Object.values(x.answers).filter((v) => v.trim()).length,
    questions: test ? questionsOf(test).length : 0,
    minutesLeft: Math.max(0, Math.ceil(((test?.minutes ?? 0) * 60_000 - (now.getTime() - x.startedAt.getTime())) / 60_000)),
    risk: x.grading?.detector.risk ?? null,
  };
}

/** Un fatto misurato sulla prova. `ms` è il momento da guardare nella registrazione. */
export interface Clue {
  text: string;
  bad: boolean;
  ms: number | null;
}
/** Risposte scritte che non sembrano nate sulla pagina (misure, non giudizi). */
export function copied(x: Assessment): { n: number; total: number } {
  // Senza registrazione non ci sono più misure: non si accusa nessuno.
  if (x.recordingDeletedAt) return { n: 0, total: 0 };
  const open = questionsOf(findTest(x.testKey)!.test).filter((q) => !q.options);
  return { n: open.filter((q) => typingSignals(x.answers[q.id] ?? '', x.typing[q.id]).length > 0).length, total: open.length };
}
export function clues(x: Assessment, events: AssessmentEvent[], now: Date): Clue[] {
  const { test } = findTest(x.testKey)!;
  const s = summary(x, now);
  const live = s.phase === 'live';
  const used = (live ? now : endOf(x)).getTime() - x.startedAt.getTime();
  const first = (kind: string) => proofAt(x, events.filter((e) => e.kind === kind));
  const out: Clue[] = [
    { text: `${clock(used)} of ${test.minutes} minutes used`, bad: x.submittedAt !== null && used < test.minutes * 60_000 * 0.2, ms: null },
    { text: `${s.answered} of ${s.questions} answered`, bad: false, ms: null },
  ];
  // Con la registrazione spariscono anche eventi e misure: non si può più dire che non è successo.
  if (x.recordingDeletedAt) return [...out, { text: `Recording deleted on ${when(x.recordingDeletedAt)}`, bad: false, ms: null }];
  const { n, total } = copied(x);
  const left = events.filter((e) => e.kind === 'left').length;
  const pasted = events.filter((e) => e.kind === 'paste').length;
  const times = (k: number) => (k === 1 ? 'once' : `${k} times`);
  if (!live && n) out.push({ text: `${n} of ${total} written answers look copied`, bad: true, ms: null });
  out.push({ text: pasted ? `Pasted ${times(pasted)}` : 'Never pasted', bad: pasted > 0, ms: first('paste') });
  out.push({ text: left ? `Left the page ${times(left)}` : 'Never left the page', bad: left > 0, ms: first('left') });
  if (x.coverage !== null && x.coverage < 100) out.push({ text: `${x.coverage}% recorded`, bad: x.coverage < LOW_COVERAGE, ms: null });
  return out;
}

/** Il momento che racconta di più: il primo incolla, o la prima uscita dalla pagina. */
export function proofAt(x: Assessment, events: AssessmentEvent[]): number | null {
  const e = events.find((k) => k.kind === 'paste') ?? events.find((k) => k.kind === 'left');
  return e ? Math.max(0, e.at.getTime() - x.startedAt.getTime()) : null;
}
/** Le due foto di quel momento; se non c'è, le ultime. shortcut: due letture in più per prova, da rivedere con centinaia di casi aperti. */
export async function proofFrames(svc: Services, x: Assessment) {
  if (x.recordingDeletedAt) return null;
  const ms = proofAt(x, await svc.store.listEvents(x.id));
  if (ms === null) return lastFrames(x);
  const names = (await svc.store.listFrames(x.id)).filter((n) => FRAME_NAME.test(n) && Number(n.slice(0, 8)) <= ms);
  const last = (source: string) => names.filter((n) => n.includes(source)).at(-1);
  const [screen, camera] = [last('screen'), last('camera')];
  return screen && camera ? { screen: frameUrl(x.id, screen), camera: frameUrl(x.id, camera) } : lastFrames(x);
}

/** L'ultima prova di ogni persona: è quella che conta. */
export function latestTests(tests: Assessment[]): Map<string, Assessment> {
  const latest = new Map<string, Assessment>();
  for (const x of tests) if ((latest.get(x.applicantId)?.startedAt.getTime() ?? 0) <= x.startedAt.getTime()) latest.set(x.applicantId, x);
  return latest;
}

export interface Case {
  x: Assessment;
  p: Applicant;
  /** Perché gli agenti l'hanno lasciata a noi. */
  why: string;
  since: Date;
}
/** Le prove che aspettano una decisione, da quella che aspetta da più tempo. */
export function waitingCases({ people, tests, now }: Pick<AdminCtx, 'people' | 'tests' | 'now'>): Case[] {
  const byId = new Map(people.map((p) => [p.id, p]));
  return tests
    .flatMap((x) => {
      const p = byId.get(x.applicantId);
      if (!p || summary(x, now).phase !== 'you') return [];
      const why = !x.grading
        ? 'The agents could not read it'
        : x.grading.detector.risk === 'high'
          ? 'High risk of text written by AI'
          : (x.coverage ?? 0) < LOW_COVERAGE
            ? `Only ${x.coverage ?? 0}% of the time was recorded`
            : 'Judged, and the last word is yours';
      return [{ x, p, why, since: judgedAt(x) ?? x.submittedAt! }];
    })
    .sort((a, b) => a.since.getTime() - b.since.getTime());
}

// ---------- la mappa ----------

export interface MapPerson {
  id: string;
  name: string;
  initials: string;
  field: Field;
  phase: Phase;
  /** Durante il test: quanta strada ha fatto, da 0 a 1 (risposte date e tempo passato). */
  progress: number;
  /** Una riga che dice cosa sta succedendo. */
  line: string;
  risk: string | null;
  /** Gli agenti non sono riusciti a leggerla. */
  unread: boolean;
  /** Pagina da aprire e ultime foto, se è in diretta. */
  href: string;
  frames: { screen: string; camera: string } | null;
}

export interface MapState {
  people: MapPerson[];
  stats: { live: number; reading: number; judged: number; you: number };
  feed: (Omit<Fact, 'at'> & { at: string })[];
  /** Il giorno dei fatti, se non è oggi. */
  day: string;
}

export function mapState(people: Applicant[], tests: Assessment[], now: Date): MapState {
  const latest = latestTests(tests);
  const list = people.map((p): MapPerson => {
    const x = latest.get(p.id);
    const phase = phaseOf(p, x, now);
    const s = x && summary(x, now);
    const agent = AGENTS[p.field].name;
    const minutes = x ? (findTest(x.testKey)?.test.minutes ?? 45) : 45;
    const line = {
      identity: `Identity: ${ID_STATUS[p.idStatus].toLowerCase()}`,
      ready: 'Verified, has not started the test',
      live: s ? `${s.answered} of ${s.questions} answered, ${s.minutesLeft} min left` : '',
      queued: `Waiting for ${agent}`,
      reading: `${agent} and Argus are reading`,
      you: x?.grading ? `${x.grading.total} of 100, needs you` : 'The agents could not read it, needs you',
      pass: x?.grading ? `Passed, ${x.grading.total} of 100` : 'Passed',
      fail: x?.grading ? `Not passed, ${x.grading.total} of 100` : 'Not passed',
      interrupted: ENDED_BY[x?.interruptedBy ?? 'silence'],
    }[phase];
    return {
      id: p.id,
      name: nameOf(p),
      initials: initialsOf(p),
      field: p.field,
      phase,
      progress: s ? Math.min(1, Math.max(s.answered / (s.questions || 1), 1 - s.minutesLeft / minutes)) : 0,
      line,
      risk: s?.risk ?? null,
      unread: x?.gradingState === 'failed',
      href: x ? `/admin/${x.id}/` : `/admin/person/${p.id}/`,
      frames: x && phase === 'live' ? lastFrames(x) : null,
    };
  });

  const count = (...phases: Phase[]) => list.filter((p) => phases.includes(p.phase)).length;
  return {
    people: list,
    stats: { live: count('live'), reading: count('queued', 'reading'), judged: tests.filter((x) => x.grading).length, you: count('you') },
    ...lastDay(people, tests, now),
  };
}

function lastDay(people: Applicant[], tests: Assessment[], now: Date): Pick<MapState, 'feed' | 'day'> {
  const facts = recent(history(people, tests, now), 5);
  return { feed: facts.map((f) => ({ ...f, at: clockTime(f.at) })), day: facts[0] && dayOf(facts[0].at) !== dayOf(now) ? dayOf(facts[0].at) : '' };
}
/** Gli ultimi fatti di uno stesso giorno: il giorno si scrive una volta sola. */
export const recent = (facts: Fact[], n: number): Fact[] => facts.filter((f) => dayOf(f.at) === dayOf(facts[0]!.at)).slice(0, n);

// ---------- cosa è successo ----------

export interface Fact {
  at: Date;
  /** Di chi si parla, e a che tappa (indice in STEPS). */
  who: string;
  step: number;
  /** Chi l'ha fatto: uno studente, un agente, una persona del team. */
  by: 'student' | 'agent' | 'team';
  text: string;
  href: string;
  /** La parte di testo da colorare. */
  mark: string;
  tone: 'ok' | 'bad' | 'open' | '';
}

export const STEPS = ['Signed up', 'Identity', 'Test started', 'Test sent', 'Judged', 'Decided by you'] as const;

/** Tutto quello che è successo, dal più recente. */
export function history(people: Applicant[], tests: Assessment[], now: Date): Fact[] {
  const facts: Fact[] = [];
  const add = (who: string, step: number, at: Date, by: Fact['by'], href: string, text: string, mark = '', tone: Fact['tone'] = '') => facts.push({ who, step, at, by, href, text, mark, tone });
  for (const p of people) {
    const href = `/admin/person/${p.id}/`;
    add(p.id, 0, p.createdAt, 'student', href, `${nameOf(p)} signed up for ${m.fields[p.field].toLowerCase()}`);
    if (p.idEventAt && p.idStatus === 'approved') add(p.id, 1, p.idEventAt, 'student', href, `${nameOf(p)} verified their identity`);
    if (p.idEventAt && p.idStatus === 'declined') add(p.id, 1, p.idEventAt, 'student', href, `${nameOf(p)}: identity declined`, 'identity declined', 'bad');
  }
  const byId = new Map(people.map((p) => [p.id, p]));
  for (const x of tests) {
    const p = byId.get(x.applicantId);
    if (!p) continue;
    const who = nameOf(p);
    const href = `/admin/${x.id}/`;
    add(p.id, 2, x.startedAt, 'student', href, `${who} started the ${m.fields[p.field].toLowerCase()} test`);
    if (statusOf(x, now) === 'interrupted') add(p.id, 3, endOf(x), 'student', href, `${who}: test over. ${ENDED_BY[x.interruptedBy ?? 'silence']}`, 'test over', 'bad');
    if (x.submittedAt) add(p.id, 3, x.submittedAt, 'student', href, `${who} sent the answers`);
    const judged = judgedAt(x);
    if (x.grading && judged) {
      add(p.id, 4, judged, 'agent', href, `${x.grading.agent} gave ${who} ${x.grading.total} of 100`, `${x.grading.total} of 100`, x.grading.total < PASS_MARK ? 'bad' : phaseOfTest(x, now) === 'you' ? 'open' : 'ok');
      if (x.grading.detector.risk === 'high') add(p.id, 4, judged, 'agent', href, `Argus sees text written by AI in the answers of ${who}`, 'text written by AI', 'bad');
    }
    if (byTeam(x)) {
      const verdict = x.result === 'pass' ? 'passed' : 'not passed';
      add(p.id, 5, x.reviewedAt!, 'team', href, `${x.reviewedBy} decided: ${who} ${verdict}`, verdict, x.result === 'pass' ? 'ok' : 'bad');
    }
  }
  return facts.sort((a, b) => b.at.getTime() - a.at.getTime());
}

export const clockTime = (d: Date) => new Intl.DateTimeFormat('en-GB', { timeStyle: 'short', timeZone: 'Europe/Berlin' }).format(d);
const dayMonth = (d: Date) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'Europe/Berlin' }).format(d);
/** L'ora se è oggi, altrimenti il giorno. */
export const stamp = (d: Date, now: Date) => (dayMonth(d) === dayMonth(now) && now.getTime() - d.getTime() < 86_400_000 ? clockTime(d) : dayMonth(d));

/** Sulla mappa e nelle tabelle le materie lunghe hanno un nome corto. */
const SHORT: Partial<Record<Field, string>> = {
  'public-admin': 'Public policy', 'health-other': 'Health professions', 'economics-finance': 'Economics, finance', business: 'Business', 'computer-science': 'Computer science',
  'math-physics': 'Maths and physics', 'chem-bio': 'Chemistry, biology', languages: 'Languages', 'arts-design': 'Architecture, design',
};
export const subjectOf = (field: Field): string => SHORT[field] ?? m.fields[field];
/** Gli agenti nell'ordine della mappa. */
export const TEAM = FIELDS.map((field) => ({ field, name: AGENTS[field].name, subject: subjectOf(field) }));
