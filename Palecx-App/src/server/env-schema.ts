import { z } from 'zod';

const required = z.string().trim().min(1);

const realSchema = z.object({
  PUBLIC_SITE_URL: z.url(),
  SESSION_SECRET: required,
  TURNSTILE_SECRET: required,
  SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: required,
  RESEND_API_KEY: required,
  MAIL_FROM: required,
  DIDIT_API_KEY: required,
  DIDIT_WORKFLOW_ID: required,
  DIDIT_WEBHOOK_SECRET: required,
  CRON_SECRET: required,
  /** Chi entra nel pannello interno: email separate da virgola. */
  ADMIN_EMAILS: required,
  /** '1' apre il test a tutti i verificati. Solo dopo l'ok dell'avvocato: fino ad allora lo fanno solo gli admin. */
  ASSESSMENT_OPEN: z.string().optional(),
  CONTACT_EMAIL: z.string().optional(),
  /** Chiave con cui scripts/agents.mjs prende le prove da correggere. Senza, gli agenti sono spenti. */
  AGENT_SECRET: z.string().optional(),
}).refine((e) => e.ASSESSMENT_OPEN !== '1' || e.CONTACT_EMAIL, {
  // Chi non vuole essere registrato deve poterci scrivere: senza indirizzo il test non si apre.
  path: ['CONTACT_EMAIL'],
});

export type RealEnv = z.output<typeof realSchema>;

export type Env =
  | ({ mock: false } & RealEnv)
  | ({ mock: true; DEMO?: string } & Partial<RealEnv> & { PUBLIC_SITE_URL: string; SESSION_SECRET: string });

/**
 * Variabili del server. Con MOCK_EXTERNAL=1 bastano PUBLIC_SITE_URL e SESSION_SECRET
 * (servizi finti); altrimenti servono tutte, e l'errore dice quali mancano.
 */
export function parseEnv(source: Readonly<Record<string, string | undefined>>): Env {
  if (source.MOCK_EXTERNAL === '1') {
    const base = z.object({ PUBLIC_SITE_URL: z.url(), SESSION_SECRET: required }).parse(source);
    const rest = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== undefined && v !== ''));
    return { ...(rest as Partial<RealEnv>), ...base, mock: true };
  }
  const result = realSchema.safeParse(source);
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((i) => String(i.path[0])))].join(', ');
    throw new Error(`Variabili del server mancanti o non valide: ${names}`);
  }
  return { ...result.data, mock: false };
}
