import {
  normalizeIdResult,
  recordingExpired,
  withoutRecording,
  type Applicant,
  type Assessment,
  type AssessmentEvent,
  type IdResult,
  type NewApplicant,
  type Store,
  type TokenResult,
} from './store';

const DAY = 24 * 60 * 60 * 1000;

interface TokenRow {
  applicantId: string;
  expiresAt: Date;
  usedAt: Date | null;
}

/** Store in memoria: usato nei test e con MOCK_EXTERNAL=1. Stesse regole di quello Supabase. */
export class MemoryStore implements Store {
  readonly applicants = new Map<string, Applicant>();
  readonly tokens = new Map<string, TokenRow>();
  readonly assessments = new Map<string, Assessment>();
  readonly events = new Map<string, AssessmentEvent[]>();
  readonly frames = new Map<string, Map<string, ArrayBuffer>>();

  async findApplicantByEmail(email: string) {
    const needle = email.trim().toLowerCase();
    for (const a of this.applicants.values()) if (a.email.toLowerCase() === needle) return { ...a };
    return null;
  }

  async getApplicant(id: string) {
    const a = this.applicants.get(id);
    return a ? { ...a } : null;
  }

  async findApplicantByReferral(code: string) {
    for (const a of this.applicants.values()) if (a.referralCode === code) return { ...a };
    return null;
  }

  private passwordHashes = new Map<string, string>();

  async getPasswordHash(id: string) {
    return this.passwordHashes.get(id) ?? null;
  }

  async insertApplicant(n: NewApplicant, passwordHash?: string) {
    if (await this.findApplicantByEmail(n.email)) throw new Error('duplicate email');
    if (await this.findApplicantByReferral(n.referralCode)) throw new Error('duplicate referral code');
    const a: Applicant = {
      ...n,
      email: n.email.toLowerCase(),
      id: crypto.randomUUID(),
      consentPrivacyAt: n.createdAt,
      emailVerifiedAt: null,
      consentBiometricAt: null,
      idStatus: 'not_started',
      idSessionId: null,
      idAttempts: 0,
      idAdult: null,
      idDeclineReason: null,
      idEventAt: null,
      lastContactAt: n.createdAt,
      listStatus: 'waitlist',
      seenTests: [],
    };
    this.applicants.set(a.id, a);
    if (passwordHash) this.passwordHashes.set(a.id, passwordHash);
    return { ...a };
  }

  async touchApplicant(id: string, at: Date) {
    this.update(id, { lastContactAt: at });
  }

  async createEmailToken(applicantId: string, tokenHash: string, expiresAt: Date) {
    this.tokens.set(tokenHash, { applicantId, expiresAt, usedAt: null });
  }

  async useEmailToken(tokenHash: string, now: Date): Promise<TokenResult> {
    const row = this.tokens.get(tokenHash);
    if (!row || !this.applicants.has(row.applicantId)) return { error: 'not_found' };
    if (row.usedAt) return { error: 'used' };
    if (row.expiresAt.getTime() <= now.getTime()) return { error: 'expired' };
    row.usedAt = now;
    return { applicantId: row.applicantId };
  }

  async markEmailVerified(id: string, at: Date) {
    const a = this.applicants.get(id);
    if (a && !a.emailVerifiedAt) this.update(id, { emailVerifiedAt: at, lastContactAt: at });
  }

  async setBiometricConsent(id: string, at: Date) {
    this.update(id, { consentBiometricAt: at });
  }

  async startIdSession(id: string, sessionId: string) {
    const a = this.applicants.get(id);
    if (!a) return;
    this.update(id, { idStatus: 'pending', idSessionId: sessionId, idAttempts: a.idAttempts + 1 });
  }

  async applyIdResult(sessionId: string, r: IdResult) {
    const a = [...this.applicants.values()].find((x) => x.idSessionId === sessionId);
    if (!a) return 'unknown_session' as const;
    if (a.idEventAt && r.eventAt.getTime() <= a.idEventAt.getTime()) return 'ignored' as const;
    const n = normalizeIdResult(r);
    this.update(a.id, {
      idStatus: n.status,
      idAdult: n.adult,
      idDeclineReason: n.reason,
      idEventAt: n.eventAt,
    });
    return 'updated' as const;
  }

  async countVerifiedReferrals(code: string) {
    let n = 0;
    for (const a of this.applicants.values()) if (a.referredBy === code && a.idStatus === 'approved') n++;
    return n;
  }

  async listApplicants() {
    return [...this.applicants.values()]
      .filter((a) => a.emailVerifiedAt)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async listAssessments() {
    return [...this.assessments.values()];
  }

  async getAssessment(id: string) {
    return this.assessments.get(id) ?? null;
  }

  async assessmentsOf(applicantId: string) {
    return [...this.assessments.values()].filter((x) => x.applicantId === applicantId).sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
  }

  async startAssessment(applicantId: string, testKey: string, at: Date) {
    const mine = await this.assessmentsOf(applicantId);
    if (mine.some((x) => x.testKey === testKey || !(x.submittedAt || x.interruptedAt))) throw new Error('duplicate or open assessment');
    const a: Assessment = {
      id: crypto.randomUUID(), applicantId, testKey, consentRecordingAt: at, startedAt: at, lastBeatAt: null, interruptedAt: null, interruptedBy: null,
      submittedAt: null, answers: {}, typing: {}, autoScore: null, coverage: null, gradingState: null, gradingAt: null, grading: null,
      result: null, reason: null, reviewedBy: null, reviewedAt: null, recordingDeletedAt: null,
    };
    this.assessments.set(a.id, a);
    return a;
  }

  async updateAssessment(id: string, patch: Partial<Assessment>, onlyOpen = false) {
    const a = this.assessments.get(id);
    if (!a || (onlyOpen && (a.submittedAt || a.interruptedAt))) return false;
    this.assessments.set(id, { ...a, ...patch });
    return true;
  }

  async addEvents(id: string, events: AssessmentEvent[]) {
    this.events.set(id, [...(this.events.get(id) ?? []), ...events]);
  }

  async listEvents(id: string) {
    return [...(this.events.get(id) ?? [])].sort((a, b) => a.at.getTime() - b.at.getTime());
  }

  async putFrame(id: string, name: string, bytes: ArrayBuffer) {
    if (!this.frames.has(id)) this.frames.set(id, new Map());
    this.frames.get(id)!.set(name, bytes);
  }

  async getFrame(id: string, name: string) {
    return this.frames.get(id)?.get(name) ?? null;
  }

  async listFrames(id: string) {
    return [...(this.frames.get(id)?.keys() ?? [])].sort();
  }

  async deleteAssessment(id: string) {
    const x = this.assessments.get(id);
    const a = x && this.applicants.get(x.applicantId);
    if (a) this.update(a.id, { seenTests: [...a.seenTests, x.testKey] });
    this.dropRecording(id);
    this.assessments.delete(id);
  }

  private dropRecording(id: string) {
    this.frames.delete(id);
    this.events.delete(id);
  }

  async cleanup(now: Date) {
    const t = now.getTime();
    let recordings = 0;
    for (const [id, a] of this.assessments) {
      if (!recordingExpired(a, now)) continue;
      this.dropRecording(id);
      this.assessments.set(id, { ...a, ...withoutRecording(a, now) });
      recordings++;
    }
    let applicants = 0;
    let tokens = 0;
    for (const [id, a] of this.applicants) {
      const unconfirmed = !a.emailVerifiedAt && a.createdAt.getTime() < t - 7 * DAY;
      const stale = a.lastContactAt.getTime() < addMonths(now, -12).getTime();
      if (unconfirmed || stale) {
        this.applicants.delete(id);
        applicants++;
        for (const [hash, row] of this.tokens) if (row.applicantId === id) this.tokens.delete(hash);
      }
    }
    for (const [hash, row] of this.tokens) {
      const old = (row.usedAt && row.usedAt.getTime() < t - 7 * DAY) || row.expiresAt.getTime() < t - 7 * DAY;
      if (old) {
        this.tokens.delete(hash);
        tokens++;
      }
    }
    return { applicants, tokens, recordings };
  }

  private update(id: string, patch: Partial<Applicant>) {
    const a = this.applicants.get(id);
    if (a) this.applicants.set(id, { ...a, ...patch });
  }
}

function addMonths(d: Date, months: number): Date {
  const out = new Date(d);
  out.setUTCMonth(out.getUTCMonth() + months);
  return out;
}
