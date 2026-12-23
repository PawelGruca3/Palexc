/**
 * Come il server legge le variabili (verificato su @astrojs/cloudflare 15 + cf/config 1.1):
 *
 * - Negli endpoint: `import { env } from 'cloudflare:workers'` (adattatore v13+;
 *   `locals.runtime.env` non esiste più).
 * - Quali variabili esistono lo decide `cloudflare.config.ts` (non più `wrangler.jsonc`,
 *   che l'adattatore rifiuta). In produzione sono segreti Cloudflare.
 * - `astro dev`: i segreti arrivano da `.dev.vars`; un valore presente nell'ambiente
 *   della shell (es. il comando `webServer` di Playwright) vince e diventa testo.
 * - Le variabili `PUBLIC_*` usate dalle pagine entrano al momento della build
 *   (`import.meta.env`), non da qui.
 *
 * Questo file importa `cloudflare:workers`, che esiste solo dentro workerd: la logica
 * pura sta in `env-schema.ts`, così i test unitari girano in Node.
 */
import { env as workerEnv } from 'cloudflare:workers';
import { parseEnv, type Env } from './env-schema';

export type { Env };

let cached: Env | undefined;

export function getEnv(_locals?: unknown): Env {
  cached ??= parseEnv(workerEnv);
  return cached;
}
