// Unisce i testi delle aree (src/i18n/messages/<area>/) in un solo oggetto per lingua.
// Gli oggetti annidati si uniscono; stringhe, numeri e array sono foglie.
// Se due aree scrivono la stessa foglia (o una foglia e un oggetto nello stesso punto) è un errore:
// ogni chiave ha un solo proprietario.

/** Chiavi che in una lingua possono restare uguali all'inglese, per area. */
export type SameAsEn = Record<'it' | 'de' | 'pl', string[]>;

type Plain = Record<string, unknown>;

const isPlain = (v: unknown): v is Plain =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function into(target: Plain, part: Plain, prefix: string): Plain {
  for (const [key, value] of Object.entries(part)) {
    const path = prefix ? `${prefix}.${key}` : key;
    const current = target[key];
    if (!Object.hasOwn(target, key)) target[key] = isPlain(value) ? into({}, value, path) : value;
    else if (isPlain(current) && isPlain(value)) into(current, value, path);
    else throw new Error(`i18n: duplicate key ${path}`);
  }
  return target;
}

export function deepMerge<T extends object[]>(...parts: T): object {
  const out: Plain = {};
  for (const part of parts) into(out, part as Plain, '');
  return out;
}
