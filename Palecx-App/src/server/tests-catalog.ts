import type { Locale } from '../i18n/locales';
import type { Field, LanguageCode } from '../lib/catalog';
import type { Applicant } from './store';

// Le domande con le risposte giuste: stanno in tests/*.json e restano sul server; al browser va solo publicTest().
// BOZZA: scritte con l'AI e controllate da altri agenti. Prima degli studenti veri le rivede un esperto per materia.

export interface Question {
  id: string;
  prompt: string;
  points: number;
  /** Domanda a scelta: opzioni e risposta giusta. */
  options?: { id: string; label: string }[];
  correct?: string;
  /** Domanda aperta: criteri "punti: cosa deve esserci" e risposta modello, per chi corregge. */
  guide?: string[];
  model?: string;
}

export interface Task {
  title: string;
  /** Il caso o le risposte dell'AI da giudicare. Una riga che comincia con ``` è un blocco di codice. */
  material: string[];
  questions: Question[];
}

export interface Test {
  key: string;
  minutes: number;
  tasks: Task[];
}

/** Una materia: versioni diverse, così chi interrompe non rivede le stesse domande. */
export interface TestSet {
  about: Record<Locale, string>;
  lang: LanguageCode;
  versions: Test[];
}

const files = import.meta.glob<TestSet>('./tests/*.json', { eager: true, import: 'default' });
export const SETS: Partial<Record<Field | 'law-de', TestSet>> = Object.fromEntries(
  Object.entries(files).map(([path, set]) => [path.slice('./tests/'.length, -'.json'.length), set]),
);

export const PASS_MARK = 70;

/** Legge ha due test: diritto tedesco per chi scrive bene in tedesco, diritto europeo per gli altri. */
export const setFor = (a: Pick<Applicant, 'field' | 'languages'>): TestSet | undefined =>
  (a.field === 'law' && a.languages.some((l) => l.code === 'de') && SETS['law-de']) || SETS[a.field];

const ALL = Object.values(SETS).flatMap((set) => set.versions.map((test) => ({ test, set })));
export const findTest = (key: string) => ALL.find((x) => x.test.key === key);

export const questionsOf = (t: Test): Question[] => t.tasks.flatMap((task) => task.questions);

export const publicTest = (t: Test, lang: string) => ({
  lang,
  minutes: t.minutes,
  tasks: t.tasks.map((task) => ({
    title: task.title,
    material: task.material,
    questions: task.questions.map(({ id, prompt, points, options }) => ({ id, prompt, points, options })),
  })),
});
export type PublicTest = ReturnType<typeof publicTest>;

/** Punti delle domande a scelta. Le aperte le legge l'agente della materia. */
export const autoScore = (t: Test, answers: Record<string, string>): number =>
  questionsOf(t).reduce((sum, q) => sum + (q.correct && answers[q.id] === q.correct ? q.points : 0), 0);
export const autoMax = (t: Test): number => questionsOf(t).reduce((sum, q) => sum + (q.correct ? q.points : 0), 0);

const MAX_ANSWER = 5000;
/** Tiene solo le domande di questo test, come testo; null se il corpo non è quello che ci aspettiamo. */
export function cleanAnswers(t: Test, input: unknown): Record<string, string> | null {
  if (!input || typeof input !== 'object') return null;
  const out: Record<string, string> = {};
  for (const q of questionsOf(t)) {
    const v = (input as Record<string, unknown>)[q.id];
    if (v === undefined) continue;
    if (typeof v !== 'string' || v.length > MAX_ANSWER) return null;
    out[q.id] = v;
  }
  return out;
}
