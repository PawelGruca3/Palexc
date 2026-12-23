/** Cosa mostra la pagina "Sei in lista" per un iscritto, dato quello che risponde `GET /api/me`. */
export type StatusView = 'approved' | 'checking' | 'pending' | 'retry' | 'final' | 'age' | 'start';

export interface MeSummary {
  idStatus: string;
  idAttempts: number;
  declineReason: string | null;
}

/** Tentativi Didit concessi (spec §6). Unica fonte: il server la riesporta come MAX_ID_ATTEMPTS. */
export const MAX_ATTEMPTS = 2;

export function statusView(me: MeSummary): StatusView {
  switch (me.idStatus) {
    case 'approved':
      return 'approved';
    case 'in_review':
      return 'checking';
    case 'pending':
      return 'pending';
    case 'declined':
    case 'expired':
      if (me.declineReason === 'age') return 'age';
      return me.idAttempts >= MAX_ATTEMPTS ? 'final' : 'retry';
    default:
      return 'start';
  }
}
