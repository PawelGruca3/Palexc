import type { Field } from './catalog';

// La squadra che corregge. Un agente per materia, più Argus che cerca testo scritto dall'AI.
// Girano sul Mac con scripts/agents.mjs. `checks` dice a ognuno a cosa stare attento.

export interface Agent {
  name: string;
  checks: string;
}

export const DETECTOR: Agent = { name: 'Argus', checks: 'whether an answer was written by an AI or copied from another screen' };

export const AGENTS: Record<Field, Agent> = {
  law: { name: 'Portia', checks: 'the exact rule and paragraph, who it applies to, and conclusions that follow from the text of the law' },
  'public-admin': { name: 'Solon', checks: 'which institution holds which power, procedure, and claims about cause and effect in policy' },
  medicine: { name: 'Galen', checks: 'mechanism, dose, contraindication and red flags; an answer that could harm a patient scores zero on that criterion' },
  'health-other': { name: 'Florence', checks: 'safe practice, drug handling, calculations and units' },
  psychology: { name: 'Psyche', checks: 'study design, statistics, and the gap between correlation and cause' },
  'economics-finance': { name: 'Pacioli', checks: 'every figure recomputed, sign and period of cash flows, double entry' },
  business: { name: 'Marco', checks: 'margins, break-even and capacity recomputed, and assumptions named' },
  'computer-science': { name: 'Lovelace', checks: 'what the code really does, edge cases and complexity' },
  'cyber-security': { name: 'Enigma', checks: 'the threat model, what a control does and does not stop, and correct use of cryptography' },
  engineering: { name: 'Archimedes', checks: 'units, free-body and circuit reasoning, and safety factors' },
  'math-physics': { name: 'Hypatia', checks: 'every step of a derivation, hypotheses of the theorem used, and units' },
  'chem-bio': { name: 'Marie', checks: 'balanced equations, stoichiometry, mechanism and experimental controls' },
  languages: { name: 'Babel', checks: 'grammar, register, ambiguity and faithfulness of a translation' },
  humanities: { name: 'Clio', checks: 'use of sources, dates, and arguments that really support their conclusion' },
  education: { name: 'Paideia', checks: 'evidence behind a teaching claim, and validity and reliability of an assessment' },
  'arts-design': { name: 'Vitruvius', checks: 'proportion, scale, contrast ratios and named principles applied to the case' },
  other: { name: 'Socrates', checks: 'logic, probability, and whether a claim is supported by the document given' },
};
