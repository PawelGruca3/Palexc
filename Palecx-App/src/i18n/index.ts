import type { Locale } from './locales';
import { deepMerge, type SameAsEn } from './merge';
import * as assessment from './messages/assessment';
import * as core from './messages/core';
import * as flow from './messages/flow';
import * as misc from './messages/misc';

export * from './locales';
export * from './routes';

// I testi sono divisi per area (src/i18n/messages/<area>/{en,it,de,pl}.ts), una per proprietario.
// en.ts è la fonte del tipo; le altre lingue fanno `satisfies typeof en`.
// t() unisce le aree; una chiave scritta da due aree fa fallire l'avvio (vedi merge.ts).
const AREAS = [core, flow, assessment, misc] as const;

export type Messages = typeof core.en & typeof flow.en & typeof assessment.en & typeof misc.en;

const build = (l: Locale) => deepMerge(...AREAS.map((a) => a[l])) as Messages;

const MESSAGES: Record<Locale, Messages> = { it: build('it'), en: build('en'), de: build('de'), pl: build('pl') };

export function t(locale: Locale): Messages {
  return MESSAGES[locale];
}

/** Chiavi che possono restare uguali all'inglese: ogni area tiene le sue, con il motivo, nel suo index.ts. */
export const SAME_AS_EN: SameAsEn = {
  it: AREAS.flatMap((a) => a.sameAsEn.it),
  de: AREAS.flatMap((a) => a.sameAsEn.de),
  pl: AREAS.flatMap((a) => a.sameAsEn.pl),
};
