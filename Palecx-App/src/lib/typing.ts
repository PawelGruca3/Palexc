/** Come è nata una risposta scritta: quanto battuto, incollato e corretto. Mai quali tasti. */
export interface Typing {
  typed: number;
  pasted: number;
  deleted: number;
  /** Millisecondi passati a scrivere, senza le pause. */
  activeMs: number;
  /** Pause di più di 3 secondi. */
  pauses: number;
}
export const emptyTyping = (): Typing => ({ typed: 0, pasted: 0, deleted: 0, activeMs: 0, pauses: 0 });

const FIELDS = Object.keys(emptyTyping()) as (keyof Typing)[];

export function cleanTyping(input: unknown, ids: string[]): Record<string, Typing> {
  const out: Record<string, Typing> = {};
  for (const id of ids) {
    const raw = (input as Record<string, Record<string, unknown>> | null)?.[id];
    if (!raw || typeof raw !== 'object') continue;
    out[id] = emptyTyping();
    for (const f of FIELDS) if (Number.isFinite(raw[f]) && (raw[f] as number) >= 0) out[id][f] = Math.round(raw[f] as number);
  }
  return out;
}

/** The real rules that spot copied text are not in this public repository: students could read them. */
export function typingSignals(_text: string, _typing: Typing | undefined): string[] {
  return [];
}
