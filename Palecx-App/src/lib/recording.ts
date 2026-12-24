/** Una foto dello schermo e una della webcam ogni 5 secondi. Usato dal registratore e dal pannello. */
export const BEAT_MS = 5000;
/** Senza battiti per 90 secondi la prova è finita: spegnere la rete non deve diventare una pausa. */
export const SILENCE_MS = 90_000;
/** Alla fine del tempo la pagina consegna da sola; il server aspetta ancora un po' per la rete lenta. */
export const DEADLINE_GRACE_MS = 2 * 60_000;

/** Cosa può succedere durante il test. Il server accetta solo questi. */
export const EVENT_KINDS = ['paste', 'left', 'back', 'no_frame', 'two_screens'] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export const FRAME_NAME = /^\d{8}-(screen|camera)\.webp$/;
export const frameName = (ms: number, source: 'screen' | 'camera') => `${String(Math.max(0, Math.round(ms))).padStart(8, '0')}-${source}.webp`;

/** mm:ss dall'inizio del test. */
export const clock = (ms: number): string => [ms / 60_000, (ms / 1000) % 60].map((n) => String(Math.floor(Math.max(0, n))).padStart(2, '0')).join(':');

/** Che parte del tempo è coperta da foto dello schermo, in percentuale. */
export function coverage(frameNames: string[], durationMs: number): number {
  const shots = frameNames.filter((n) => n.endsWith('-screen.webp')).length;
  return Math.min(100, Math.round((shots * BEAT_MS * 100) / Math.max(durationMs, BEAT_MS)));
}
/** Sotto questa soglia il pannello lo segnala e gli agenti non promuovono da soli. */
export const LOW_COVERAGE = 80;
