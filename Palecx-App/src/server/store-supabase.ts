import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  normalizeIdResult,
  recordingExpired,
  withoutRecording,
  type Applicant,
  type Assessment,
  type IdResult,
  type NewApplicant,
  type Store,
  type TokenResult,
} from './store';

/** Riga di `applicants` come la restituisce Postgres. */
interface ApplicantRow {
  id: string;
  created_at: string;
  email: string;
  first_name: string;
  last_name: string;
  country: string;
  university: string;
  program: string;
  field: string;
  level: string;
  tier: string;
  languages: unknown;
  hours_per_week: number;
  work_status: string;
  locale: string;
  referral_code: string;
  referred_by: string | null;
  consent_privacy_at: string;
  email_verified_at: string | null;
  consent_biometric_at: string | null;
  id_status: string;
  id_session_id: string | null;
  id_attempts: number;
  id_adult: boolean | null;
  id_decline_reason: string | null;
  id_event_at: string | null;
  last_contact_at: string;
  list_status: string;
  seen_tests: string[];
}

const date = (s: string | null) => (s ? new Date(s) : null);

function fromRow(r: ApplicantRow): Applicant {
  return {
    id: r.id,
    createdAt: new Date(r.created_at),
    email: r.email,
    firstName: r.first_name,
    lastName: r.last_name,
    country: r.country as Applicant['country'],
    university: r.university,
    program: r.program,
    field: r.field as Applicant['field'],
    level: r.level as Applicant['level'],
    tier: r.tier as Applicant['tier'],
    languages: r.languages as Applicant['languages'],
    hoursPerWeek: r.hours_per_week,
    workStatus: r.work_status as Applicant['workStatus'],
    locale: r.locale as Applicant['locale'],
    referralCode: r.referral_code,
    referredBy: r.referred_by,
    consentPrivacyAt: new Date(r.consent_privacy_at),
    emailVerifiedAt: date(r.email_verified_at),
    consentBiometricAt: date(r.consent_biometric_at),
    idStatus: r.id_status as Applicant['idStatus'],
    idSessionId: r.id_session_id,
    idAttempts: r.id_attempts,
    idAdult: r.id_adult,
    idDeclineReason: r.id_decline_reason as Applicant['idDeclineReason'],
    idEventAt: date(r.id_event_at),
    lastContactAt: new Date(r.last_contact_at),
    listStatus: r.list_status as Applicant['listStatus'],
    seenTests: r.seen_tests,
  };
}

type Row = Record<string, unknown>;
/** started_at ↔ startedAt; le colonne *_at diventano date. */
const toAssessment = (row: Row) =>
  Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k.replace(/_(\w)/g, (_, c: string) => c.toUpperCase()), typeof v === 'string' && k.endsWith('_at') ? new Date(v) : v]),
  ) as unknown as Assessment;
const toRow = (patch: Partial<Assessment>): Row => Object.fromEntries(Object.entries(patch).map(([k, v]) => [k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`), v]));

const PAGE = 1000;

function check<T>(result: { data: T; error: { message: string } | null }, what: string): T {
  if (result.error) throw new Error(`Supabase ${what}: ${result.error.message}`);
  return result.data;
}

export function supabaseStore(url: string, serviceRoleKey: string): Store {
  const db: SupabaseClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const one = async (column: string, value: string) => {
    const row = check(await db.from('applicants').select('*').eq(column, value).maybeSingle(), `select by ${column}`);
    return row ? fromRow(row as ApplicantRow) : null;
  };
  const patch = async (id: string, values: Record<string, unknown>) => {
    check(await db.from('applicants').update(values).eq('id', id), 'update');
  };

  const recordings = db.storage.from('recordings');

  /** Tutte le righe, a pagine: Supabase ne restituisce al massimo 1000 per volta. */
  const all = async <T>(page: (from: number) => Promise<T[]>): Promise<T[]> => {
    const out: T[] = [];
    for (;;) {
      const rows = await page(out.length);
      out.push(...rows);
      if (rows.length < PAGE) return out;
    }
  };
  const listFrames = (id: string) =>
    all(async (offset) => check(await recordings.list(id, { limit: PAGE, offset, sortBy: { column: 'name', order: 'asc' } }), 'list frames')!.map((f) => f.name));
  /** Foto ed eventi via; per ultima la data, così se qualcosa fallisce si riprova. */
  const dropRecording = async (a: Assessment, now: Date) => {
    const { id } = a;
    const names = await listFrames(id);
    for (let i = 0; i < names.length; i += PAGE) check(await recordings.remove(names.slice(i, i + PAGE).map((n) => `${id}/${n}`)), 'delete frames');
    check(await db.from('assessment_events').delete().eq('assessment_id', id), 'delete events');
    check(await db.from('assessments').update(toRow(withoutRecording(a, now))).eq('id', id), 'mark recording deleted');
  };
  const listAssessments = () =>
    all(async (from) =>
      (check(await db.from('assessments').select('*').order('started_at').order('id').range(from, from + PAGE - 1), 'list assessments') as Row[]).map(toAssessment),
    );

  return {
    findApplicantByEmail: (email) => one('email', email.trim().toLowerCase()),
    getApplicant: (id) => one('id', id),
    findApplicantByReferral: (code) => one('referral_code', code),

    async getPasswordHash(id: string) {
      const row = check(await db.from('applicants').select('password_hash').eq('id', id).maybeSingle(), 'password hash');
      return (row as { password_hash: string | null } | null)?.password_hash ?? null;
    },

    async insertApplicant(a: NewApplicant, passwordHash?: string) {
      const at = a.createdAt.toISOString();
      const row = check(
        await db
          .from('applicants')
          .insert({
            created_at: at,
            email: a.email.toLowerCase(),
            first_name: a.firstName,
            last_name: a.lastName,
            country: a.country,
            university: a.university,
            program: a.program,
            field: a.field,
            level: a.level,
            tier: a.tier,
            languages: a.languages,
            hours_per_week: a.hoursPerWeek,
            work_status: a.workStatus,
            locale: a.locale,
            referral_code: a.referralCode,
            referred_by: a.referredBy,
            consent_privacy_at: at,
            last_contact_at: at,
            ...(passwordHash ? { password_hash: passwordHash } : {}),
          })
          .select('*')
          .single(),
        'insert applicant',
      );
      return fromRow(row as ApplicantRow);
    },

    touchApplicant: (id, at) => patch(id, { last_contact_at: at.toISOString() }),

    async createEmailToken(applicantId, tokenHash, expiresAt) {
      check(
        await db.from('email_tokens').insert({ token_hash: tokenHash, applicant_id: applicantId, expires_at: expiresAt.toISOString() }),
        'insert token',
      );
    },

    async useEmailToken(tokenHash, now): Promise<TokenResult> {
      const rows = check(await db.rpc('use_email_token', { p_hash: tokenHash, p_now: now.toISOString() }), 'use token') as {
        applicant_id: string | null;
        error: 'not_found' | 'expired' | 'used' | null;
      }[];
      const r = rows[0];
      if (r?.applicant_id) return { applicantId: r.applicant_id };
      return { error: r?.error ?? 'not_found' };
    },

    async markEmailVerified(id, at) {
      check(
        await db
          .from('applicants')
          .update({ email_verified_at: at.toISOString(), last_contact_at: at.toISOString() })
          .eq('id', id)
          .is('email_verified_at', null),
        'verify email',
      );
    },

    setBiometricConsent: (id, at) => patch(id, { consent_biometric_at: at.toISOString() }),

    async startIdSession(id, sessionId) {
      check(await db.rpc('start_id_session', { p_id: id, p_session: sessionId }), 'start id session');
    },

    async applyIdResult(sessionId, r: IdResult) {
      const n = normalizeIdResult(r);
      const out = check(
        await db.rpc('apply_id_result', {
          p_session: sessionId,
          p_status: n.status,
          p_adult: n.adult,
          p_reason: n.reason,
          p_event_at: n.eventAt.toISOString(),
        }),
        'apply id result',
      );
      return out as 'updated' | 'ignored' | 'unknown_session';
    },

    async countVerifiedReferrals(code) {
      const { count, error } = await db
        .from('applicants')
        .select('id', { count: 'exact', head: true })
        .eq('referred_by', code)
        .eq('id_status', 'approved');
      if (error) throw new Error(`Supabase count referrals: ${error.message}`);
      return count ?? 0;
    },

    listApplicants: () =>
      all(async (from) =>
        (check(
          await db.from('applicants').select('*').not('email_verified_at', 'is', null).order('created_at', { ascending: false }).order('id').range(from, from + PAGE - 1),
          'list applicants',
        ) as ApplicantRow[]).map(fromRow),
      ),

    listAssessments,

    async getAssessment(id) {
      const row = check(await db.from('assessments').select('*').eq('id', id).maybeSingle(), 'get assessment');
      return row ? toAssessment(row as Row) : null;
    },

    async assessmentsOf(applicantId) {
      return (check(await db.from('assessments').select('*').eq('applicant_id', applicantId).order('started_at'), 'assessments of') as Row[]).map(toAssessment);
    },

    async startAssessment(applicantId, testKey, at) {
      const row = check(
        await db.from('assessments').insert(toRow({ applicantId, testKey, consentRecordingAt: at, startedAt: at })).select('*').single(),
        'start assessment',
      );
      return toAssessment(row as Row);
    },

    async updateAssessment(id, patch, onlyOpen = false) {
      let q = db.from('assessments').update(toRow(patch)).eq('id', id);
      if (onlyOpen) q = q.is('submitted_at', null).is('interrupted_at', null);
      return (check(await q.select('id'), 'update assessment') as Row[]).length > 0;
    },

    async addEvents(id, events) {
      check(await db.from('assessment_events').insert(events.map((e) => ({ assessment_id: id, at: e.at.toISOString(), kind: e.kind, detail: e.detail }))), 'add events');
    },

    listEvents: (id) =>
      all(async (from) =>
        (check(await db.from('assessment_events').select('at, kind, detail').eq('assessment_id', id).order('at').order('id').range(from, from + PAGE - 1), 'list events') as { at: string; kind: string; detail: string | null }[]).map(
          (e) => ({ ...e, at: new Date(e.at) }),
        ),
      ),

    async putFrame(id, name, bytes) {
      check(await recordings.upload(`${id}/${name}`, bytes, { contentType: 'image/webp' }), 'save frame');
    },

    async getFrame(id, name) {
      // Un guasto passeggero non è una foto che manca: si riprova una volta, poi è un errore.
      for (let left = 1; ; left--) {
        const { data, error } = await recordings.download(`${id}/${name}`);
        if (data) return data.arrayBuffer();
        if (/not.?found/i.test(error.message)) return null;
        if (!left) throw error;
      }
    },

    listFrames,

    async deleteAssessment(id, now) {
      const row = check(await db.from('assessments').select('*').eq('id', id).maybeSingle(), 'get assessment');
      if (!row) return;
      const x = toAssessment(row as Row);
      const a = await one('id', x.applicantId);
      if (a) await patch(a.id, { seen_tests: [...a.seenTests, x.testKey] });
      await dropRecording(x, now);
      check(await db.from('assessments').delete().eq('id', id), 'delete assessment');
    },

    async cleanup(now) {
      // Le registrazioni prima degli iscritti: il database rifiuta di cancellare chi ha ancora foto.
      let expired = 0;
      for (const a of (await listAssessments()).filter((x) => recordingExpired(x, now))) {
        await dropRecording(a, now);
        expired++;
      }
      const out = check(await db.rpc('cleanup', { now: now.toISOString() }), 'cleanup') as { applicants: number; tokens: number };
      return { applicants: out.applicants, tokens: out.tokens, recordings: expired };
    },
  };
}
