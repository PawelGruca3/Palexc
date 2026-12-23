export type Tier = 'student' | 'expert';

export const FIELDS = [
  'law',
  'public-admin',
  'medicine',
  'health-other',
  'psychology',
  'economics-finance',
  'business',
  'computer-science',
  'cyber-security',
  'engineering',
  'math-physics',
  'chem-bio',
  'languages',
  'humanities',
  'education',
  'arts-design',
  'other',
] as const;
export type Field = (typeof FIELDS)[number];

export const LEVELS = ['bachelor', 'master', 'state-exam', 'phd', 'graduate'] as const;
export type Level = (typeof LEVELS)[number];

export function tierOf(level: Level): Tier {
  return level === 'phd' || level === 'graduate' ? 'expert' : 'student';
}

/** 27 Paesi UE, poi GB, CH, NO, IS, LI; XX = altro. */
export const COUNTRIES = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU',
  'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
  'GB', 'CH', 'NO', 'IS', 'LI',
  'XX',
] as const;
export type Country = (typeof COUNTRIES)[number];

/** 24 lingue ufficiali UE, poi norvegese, islandese, ucraino, turco, russo, arabo, cinese (ISO 639-1). */
export const LANGUAGES = [
  'bg', 'hr', 'cs', 'da', 'nl', 'en', 'et', 'fi', 'fr', 'de', 'el', 'hu', 'ga', 'it', 'lv', 'lt', 'mt', 'pl',
  'pt', 'ro', 'sk', 'sl', 'es', 'sv',
  'no', 'is', 'uk', 'tr', 'ru', 'ar', 'zh',
] as const;
export type LanguageCode = (typeof LANGUAGES)[number];

export const WORK_STATUS = ['eu', 'non-eu-de-permit', 'non-eu-other', 'unsure'] as const;
export type WorkStatus = (typeof WORK_STATUS)[number];
