import type { Locale } from '../i18n/locales';
import type { Typing } from '../lib/typing';
import type { Country, Field, LanguageCode, Level, Tier, WorkStatus } from '../lib/catalog';

export type IdStatus = 'not_started' | 'pending' | 'in_review' | 'approved' | 'declined' | 'expired';
export type DeclineReason = 'age' | 'document' | 'other';
export type ListStatus = 'waitlist' | 'invited' | 'removed';

export interface LanguageSkill {
  code: LanguageCode;
  level: 'native' | 'c1';
}

export interface NewApplicant {
  email: string;
  firstName: string;
  lastName: string;
  country: Country;
  university: string;
  /** Il corso di studi, a parole sue. */
  program: string;
  field: Field;
  level: Level;
  tier: Tier;
  languages: LanguageSkill[];
  hoursPerWeek: number;
  workStatus: WorkStatus;
  locale: Locale;
  referralCode: string;
  referredBy: string | null;
  createdAt: Date;
}

export interface Applicant extends NewApplicant {
  /** Versioni del test di prove cancellate: non gli tornano più. */
  seenTests: string[];
  id: string;
  consentPrivacyAt: Date;
  emailVerifiedAt: Date | null;
  consentBiometricAt: Date | null;
  idStatus: IdStatus;
  idSessionId: string | null;
  idAttempts: number;
  idAdult: boolean | null;
  idDeclineReason: DeclineReason | null;
  idEventAt: Date | null;
  lastContactAt: Date;
  listStatus: ListStatus;
}

export interface IdResult {
  status: IdStatus;
  adult: boolean | null;
  reason: DeclineReason | null;
  eventAt: Date;
}

export interface AssessmentEvent {
  at: Date;
  kind: string;
  detail: string | null;
}

/** Il giudizio degli agenti su una prova consegnata. */
export interface Grading {
  agent: string;
  /** Quando è stato dato (ISO). I giudizi più vecchi non ce l'hanno. */
  at?: string;
  questions: { id: string; criteria: { text: string; max: number; awarded: number; why: string }[] }[];
  total: number;
  /** Il motivo scritto per lo studente, nella sua lingua. */
  summary: string;
  detector: { agent: string; risk: 'low' | 'medium' | 'high'; reasons: string[] };
}

export interface Assessment {
  id: string;
  applicantId: string;
  testKey: string;
  consentRecordingAt: Date;
  startedAt: Date;
  /** Ultimo battito ricevuto: se manca da troppo, la prova è finita. */
  lastBeatAt: Date | null;
  interruptedAt: Date | null;
  interruptedBy: 'screen' | 'camera' | 'page' | 'replaced' | 'silence' | null;
  submittedAt: Date | null;
  /** Si aggiornano a ogni battito, non solo alla consegna. */
  answers: Record<string, string>;
  typing: Record<string, Typing>;
  autoScore: number | null;
  /** Percentuale del tempo coperta da foto dello schermo. */
  coverage: number | null;
  gradingState: 'queued' | 'reading' | 'done' | 'failed' | null;
  gradingAt: Date | null;
  grading: Grading | null;
  result: 'pass' | 'fail' | null;
  reason: string | null;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  recordingDeletedAt: Date | null;
}

export type TokenResult = { applicantId: string } | { error: 'not_found' | 'expired' | 'used' };

export interface Store {
  findApplicantByEmail(email: string): Promise<Applicant | null>;
  getApplicant(id: string): Promise<Applicant | null>;
  findApplicantByReferral(code: string): Promise<Applicant | null>;
  /** `passwordHash` è l'hash scelto nel modulo (mai la password). Non fa parte di `Applicant`: non esce con i dati dell'iscritto. */
  insertApplicant(a: NewApplicant, passwordHash?: string): Promise<Applicant>;
  /** L'hash della password di una persona, per l'accesso con password; null se non ne ha scelta una. */
  getPasswordHash(id: string): Promise<string | null>;
  /** Aggiorna `last_contact_at` (per esempio quando la stessa email si iscrive di nuovo). */
  touchApplicant(id: string, at: Date): Promise<void>;
  createEmailToken(applicantId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  useEmailToken(tokenHash: string, now: Date): Promise<TokenResult>;
  markEmailVerified(id: string, at: Date): Promise<void>;
  setBiometricConsent(id: string, at: Date): Promise<void>;
  startIdSession(id: string, sessionId: string): Promise<void>;
  applyIdResult(sessionId: string, r: IdResult): Promise<'updated' | 'ignored' | 'unknown_session'>;
  countVerifiedReferrals(code: string): Promise<number>;
  /** Tutti gli iscritti con email confermata, i più recenti prima (pannello interno). */
  listApplicants(): Promise<Applicant[]>;
  listAssessments(): Promise<Assessment[]>;
  getAssessment(id: string): Promise<Assessment | null>;
  /** Le prove di una persona, dalla prima all'ultima. */
  assessmentsOf(applicantId: string): Promise<Assessment[]>;
  startAssessment(applicantId: string, testKey: string, at: Date): Promise<Assessment>;
  /** Con `onlyOpen` vale solo se la prova non è consegnata né interrotta. Dice se ha aggiornato. */
  updateAssessment(id: string, patch: Partial<Assessment>, onlyOpen?: boolean): Promise<boolean>;
  addEvents(id: string, events: AssessmentEvent[]): Promise<void>;
  listEvents(id: string): Promise<AssessmentEvent[]>;
  /** Foto della registrazione: il nome è "<ms dall'inizio>-screen.webp" o "-camera.webp". */
  putFrame(id: string, name: string, bytes: ArrayBuffer): Promise<void>;
  getFrame(id: string, name: string): Promise<ArrayBuffer | null>;
  listFrames(id: string): Promise<string[]>;
  /** Toglie la prova con foto ed eventi, e ricorda quale versione era: per chi ritira il consenso. */
  deleteAssessment(id: string, now: Date): Promise<void>;
  cleanup(now: Date): Promise<{ applicants: number; tokens: number; recordings: number }>;
}

export const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

/** Quello che cambia nella prova quando si cancella la registrazione: spariscono anche le misure di Argus. */
export const withoutRecording = (a: Assessment, now: Date): Partial<Assessment> => ({
  recordingDeletedAt: now,
  typing: {},
  grading: a.grading && { ...a.grading, detector: { ...a.grading.detector, reasons: [] } },
});

/** Foto ed eventi si cancellano 30 giorni dopo l'esito, e comunque 90 giorni dopo l'inizio (scritto nel consenso). */
export function recordingExpired(a: Assessment, now: Date): boolean {
  const days = (d: Date) => (now.getTime() - d.getTime()) / 86_400_000;
  return !a.recordingDeletedAt && (days(a.startedAt) > 90 || (a.reviewedAt !== null && days(a.reviewedAt) > 30));
}
export { MAX_ATTEMPTS as MAX_ID_ATTEMPTS } from '../lib/status';

/** Regola dell'età (spec §6): "approvato" vale solo con maggiore età confermata. */
export function normalizeIdResult(r: IdResult): IdResult {
  if (r.status === 'approved' && r.adult !== true) return { ...r, status: 'declined', reason: 'age' };
  if (r.status !== 'declined') return { ...r, reason: null };
  return r;
}
