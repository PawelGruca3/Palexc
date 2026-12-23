import type { SameAsEn } from '../../merge';

export { en } from './en';
export { it } from './it';
export { de } from './de';
export { pl } from './pl';

// Chiavi di quest'area che possono restare uguali all'inglese, con il motivo.
export const sameAsEn: SameAsEn = {
  it: ['footer.privacy', 'nav.assessment'], // "Privacy" e "Test" si dicono così
  de: ['nav.done', 'nav.assessment'], // "Status" e "Test" sono parole tedesche
  pl: ['nav.done', 'nav.assessment'], // "Status" e "Test" sono parole polacche
};
