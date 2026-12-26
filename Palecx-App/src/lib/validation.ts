import { z } from 'zod';
import { LOCALES } from '../i18n/locales';
import { COUNTRIES, FIELDS, LANGUAGES, LEVELS, WORK_STATUS } from './catalog';

export type ErrorCode = 'required' | 'invalid' | 'too_long' | 'too_many' | 'consent' | 'too_short' | 'mismatch';
const CODES = new Set<string>(['required', 'invalid', 'too_long', 'too_many', 'consent', 'too_short', 'mismatch']);

/** Campo assente → `required`, tipo sbagliato → `invalid`. */
const missingOr = (fallback: ErrorCode) => (issue: { input?: unknown }) =>
  issue.input === undefined || issue.input === null ? 'required' : fallback;

const text = (min: number, max: number, short: ErrorCode = 'required') =>
  z
    .string({ error: missingOr('invalid') })
    .trim()
    .min(1, { error: 'required' })
    .min(min, { error: short })
    .max(max, { error: 'too_long' });

const email = z
  .string({ error: missingOr('invalid') })
  .trim()
  .toLowerCase()
  .min(1, { error: 'required' })
  .max(254, { error: 'too_long' })
  .pipe(z.email({ error: 'invalid' }));

/** Nessun trim: gli spazi fanno parte della password. Il confronto con la ripetizione lo fa il modulo. */
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;
const password = z
  .string({ error: missingOr('invalid') })
  .min(1, { error: 'required' })
  .min(PASSWORD_MIN, { error: 'too_short' })
  .max(PASSWORD_MAX, { error: 'too_long' })
  .refine((v) => v.trim() !== '', { error: 'required' });

const oneOf = <T extends readonly [string, ...string[]]>(values: T) => z.enum(values, { error: missingOr('invalid') });

const turnstileToken = z.string({ error: missingOr('invalid') }).min(1, { error: 'required' }).max(4096, { error: 'too_long' });

const signupSchema = z.object({
  firstName: text(1, 60),
  lastName: text(1, 60),
  email,
  password,
  country: oneOf(COUNTRIES),
  university: text(2, 120, 'invalid'),
  program: text(2, 120, 'invalid'),
  field: oneOf(FIELDS),
  level: oneOf(LEVELS),
  languages: z
    .array(z.object({ code: oneOf(LANGUAGES), level: oneOf(['native', 'c1'] as const) }), { error: missingOr('invalid') })
    .min(1, { error: 'required' })
    .max(6, { error: 'too_many' })
    .refine((list) => new Set(list.map((l) => l.code)).size === list.length, { error: 'invalid' }),
  hoursPerWeek: z
    .number({ error: missingOr('invalid') })
    .int({ error: 'invalid' })
    .min(2, { error: 'invalid' })
    .max(20, { error: 'invalid' }),
  workStatus: oneOf(WORK_STATUS),
  locale: oneOf(LOCALES),
  ref: z
    .string()
    .trim()
    .max(32, { error: 'too_long' })
    .optional()
    .transform((v) => (v ? v.toUpperCase() : undefined)),
  consentPrivacy: z.literal(true, { error: 'consent' }),
  turnstileToken,
});

export type SignupInput = z.output<typeof signupSchema>;

export type ParseResult<T> = { ok: true; data: T } | { ok: false; errors: Partial<Record<keyof T, ErrorCode>> };

function run<S extends z.ZodType>(schema: S, input: unknown): ParseResult<z.output<S>> {
  const result = schema.safeParse(input);
  if (result.success) return { ok: true, data: result.data };
  const errors: Record<string, ErrorCode> = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0];
    if (typeof key !== 'string' || key in errors) continue;
    errors[key] = CODES.has(issue.message) ? (issue.message as ErrorCode) : 'invalid';
  }
  return { ok: false, errors: errors as Partial<Record<keyof z.output<S>, ErrorCode>> };
}

export function parseSignup(input: unknown): ParseResult<SignupInput> {
  return run(signupSchema, input);
}
