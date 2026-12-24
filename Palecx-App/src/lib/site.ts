/**
 * Dati del sito letti al momento della build (pagine statiche).
 * I valori mancanti si vedono come `[[DA COMPILARE: …]]`: il test con LAUNCH=1 (tests/e2e/legal.spec.ts)
 * impedisce di andare online con un segnaposto. Si compilano in site/.env (vedi .env.example).
 */
const env: Record<string, string | undefined> = import.meta.env ?? {};

export const CONTACT_EMAIL: string = env.CONTACT_EMAIL || '[[DA COMPILARE: CONTACT_EMAIL]]';
/** Nomi e cognomi dei fondatori, come vanno nell'Impressum (§ 5 DDG). Decisione di Alexander
 * (18/12/2026, PROMPT.md tagli punto 8): finché la società non esiste, i responsabili sono loro due. */
export const FOUNDERS: string = env.LEGAL_FOUNDERS || 'Pawel Gruca, Alexander Colucci';
/** Indirizzo postale completo (via, CAP, Berlino). */
export const ADDRESS: string = env.LEGAL_ADDRESS || '[[DA COMPILARE: LEGAL_ADDRESS]]';
/** Stato della società. Senza LEGAL_COMPANY: «in costituzione» nella lingua della pagina (tagli punto 8). */
export const COMPANY: string = env.LEGAL_COMPANY || '';
export const COMPANY_IN_FORMATION = { it: 'azienda in costituzione', en: 'company in formation', de: 'Unternehmen in Gründung', pl: 'firma w trakcie zakładania' } as const;
