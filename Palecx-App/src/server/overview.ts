import { FIELDS, type Field, type LanguageCode } from '../lib/catalog';
import { latestTests, m, nameOf, phaseOf, summary, TONE, type Phase, type Tone } from './admin';
import type { Applicant, Assessment } from './store';
import { PASS_MARK } from './tests-catalog';

// I conti della prima pagina. Ogni persona è un filo che va dall'iscrizione ai suoi punti.

/** Larghezze in percentuale, altezze in pixel: il disegno si allarga senza deformare i punti. */
export const HEIGHT = 380;
const TOP = 46; // sopra il 100 c'è posto per i nomi di chi aspetta
const PLOT = 300;
export const scoreY = (score: number) => TOP + ((100 - score) / 100) * PLOT;
export const PASS_Y = scoreY(PASS_MARK);

const STAGES = [
  { key: 'signed', label: 'Signed up', x: 0 },
  { key: 'verified', label: 'Verified', x: 19 },
  { key: 'started', label: 'Started', x: 38 },
  { key: 'sent', label: 'Sent', x: 57 },
] as const;
/** Qui le curve hanno finito di salire: da qui a destra il filo è dritto, e i punti ci si mettono sopra. */
export const LANDING = 79;
const DOT = 14;

export interface Thread {
  name: string;
  href: string;
  tone: Tone;
  path: string;
  /** Dove finisce. Chi ha i punti è atterrato: `rank` dice quanti posti a sinistra sta, per non coprire chi ne ha altrettanti. */
  x: number;
  y: number;
  rank: number | null;
  line: string;
}
export interface Threads {
  stages: { key: string; label: string; x: number; count: number }[];
  threads: Thread[];
  /** Il posto più a sinistra: se sono tanti, i punti si stringono. */
  most: number;
  count: Record<Tone, number>;
}

const REACHED: Record<Phase, number> = { identity: 1, ready: 2, live: 3, interrupted: 3, queued: 4, reading: 4, you: 4, pass: 4, fail: 4 };
/** Dall'alto in basso: chi ha i punti, chi è dagli agenti, chi sta facendo il test, chi si è fermato (prima chi è arrivato più avanti). */
const ORDER: Record<Phase, number> = { pass: 0, you: 0, fail: 0, reading: 1, queued: 1, live: 2, interrupted: 3, ready: 4, identity: 5 };

export function threads(people: Applicant[], tests: Assessment[], now: Date): Threads {
  const latest = latestTests(tests);
  const all = people.map((p) => {
    const x = latest.get(p.id);
    const phase = phaseOf(p, x, now);
    const judged = phase === 'pass' || phase === 'you' || phase === 'fail';
    return { p, x, phase, score: judged ? (x?.grading?.total ?? null) : null, s: x && summary(x, now) };
  });
  // Lo stesso ordine in ogni colonna, per esito, e la stessa distanza fra i fili: il fascio si assottiglia
  // solo quando qualcuno esce, e chi esce sta in basso, così non taglia la strada agli altri.
  all.sort((a, b) => ORDER[a.phase] - ORDER[b.phase] || (b.score ?? -1) - (a.score ?? -1));
  const gap = Math.min(10, 240 / Math.max(1, all.length));
  const lanes = STAGES.map((_, k) => {
    const here = all.filter((a) => REACHED[a.phase] > k);
    return new Map(here.map((a, i) => [a, scoreY(50) + (i - (here.length - 1) / 2) * gap]));
  });
  const landed: { y: number; rank: number }[] = [];
  const stopped = [0, 0, 0, 0];
  const list = all.map((one): Thread => {
    const { p, x, phase, score, s } = one;
    const reached = REACHED[phase];
    const from = STAGES[reached - 1]!;
    const step = (STAGES[reached]?.x ?? LANDING) - from.x;
    const lane = (k: number) => lanes[k]!.get(one)!;
    let end = { x: LANDING, y: scoreY(score ?? 0) };
    if (TONE[phase] === 'off') {
      const k = stopped[reached - 1]!++;
      end = { x: from.x + step * (0.5 + ((Math.floor(k / 6) % 8) / 8) * 0.45), y: HEIGHT - 6 - ((lanes[reached - 1]!.size - (lanes[reached]?.size ?? 0) - 1 - k) % 6) * DOT };
    } else if (score === null) {
      // In corso: avanti sul filo quanto ha fatto.
      const done = phase === 'live' ? s!.answered / (s!.questions || 1) : 0.3;
      end = { x: from.x + step * (0.1 + done * 0.8), y: lane(reached - 1) };
    }
    let rank = 0;
    if (score !== null) {
      while (landed.some((d) => d.rank === rank && Math.abs(d.y - end.y) < DOT)) rank++;
      landed.push({ y: end.y, rank });
    }
    const points = [...STAGES.slice(0, reached).map((stage, k) => ({ x: stage.x, y: lane(k) })), end];
    const n = (v: number) => Math.round(v * 10) / 10;
    const path = points.map((q, k) => {
      if (!k) return `M${q.x} ${n(q.y)}`;
      const b = points[k - 1]!;
      const mid = n((b.x + q.x) / 2);
      return `C${mid} ${n(b.y)} ${mid} ${n(q.y)} ${n(q.x)} ${n(q.y)}`;
    });
    const label = { identity: 'identity not verified yet', ready: 'verified, no test yet', live: 'taking the test', queued: 'waiting for the agents', reading: 'being read', interrupted: 'test interrupted', you: 'needs you', pass: 'passed', fail: 'not passed' }[phase];
    return {
      name: nameOf(p),
      href: x ? `/admin/${x.id}/` : `/admin/person/${p.id}/`,
      tone: TONE[phase],
      path: path.join(''),
      x: n(end.x),
      y: n(end.y),
      rank: score === null ? null : rank,
      line: `${m.fields[p.field]}, ${score === null ? '' : `${score} points, `}${label}`,
    };
  });
  return {
    stages: STAGES.map(({ key, label, x }, k) => ({ key, label, x, count: all.filter((a) => REACHED[a.phase] > k).length })),
    threads: list,
    most: Math.max(1, ...landed.map((d) => d.rank)),
    count: Object.fromEntries((['pass', 'you', 'fail', 'now', 'off'] as const).map((tone) => [tone, list.filter((l) => l.tone === tone).length])) as Record<Tone, number>,
  };
}

export interface Coverage {
  languages: LanguageCode[];
  hours: number;
  people: number;
  rows: { field: Field; signed: number; passed: number; hours: number; by: Partial<Record<LanguageCode, number>> }[];
}

/** Chi possiamo mettere al lavoro: chi ha passato il test, per materia e per lingua. */
export function coverage(people: Applicant[], tests: Assessment[], now: Date): Coverage {
  const latest = latestTests(tests);
  const passed = people.filter((p) => phaseOf(p, latest.get(p.id), now) === 'pass');
  const speak = (list: Applicant[]) => {
    const by: Partial<Record<LanguageCode, number>> = {};
    for (const p of list) for (const l of p.languages) by[l.code] = (by[l.code] ?? 0) + 1;
    return by;
  };
  const hours = (list: Applicant[]) => list.reduce((n, p) => n + p.hoursPerWeek, 0);
  const all = speak(passed);
  return {
    languages: (Object.keys(all) as LanguageCode[]).sort((a, b) => all[b]! - all[a]! || a.localeCompare(b)),
    hours: hours(passed),
    people: passed.length,
    rows: FIELDS.map((field) => {
      const here = passed.filter((p) => p.field === field);
      return { field, signed: people.filter((p) => p.field === field).length, passed: here.length, hours: hours(here), by: speak(here) };
    }),
  };
}
