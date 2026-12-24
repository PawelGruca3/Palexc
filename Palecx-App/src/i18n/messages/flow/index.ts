import type { SameAsEn } from '../../merge';

export { en } from './en';
export { it } from './it';
export { de } from './de';
export { pl } from './pl';

// Chiavi di quest'area che possono restare uguali all'inglese, con il motivo.
export const sameAsEn: SameAsEn = {
  it: [
    'join.who.email', // "Email" si scrive così anche in italiano
  ],
  de: [],
  pl: [],
};
