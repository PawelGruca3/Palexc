import { bindings, defineConfig } from 'cf/config';

/**
 * Variabili lette dal server (src/server/env.ts). In produzione sono segreti Cloudflare
 * (`cf secret put` / dashboard). In sviluppo (`astro dev`) un valore presente nell'ambiente
 * della shell, per esempio nel comando `webServer` di Playwright, diventa una variabile di
 * testo; altrimenti si legge da `.dev.vars`.
 */
const SERVER_VARS = [
  'PUBLIC_SITE_URL',
  'TURNSTILE_SECRET',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
  'RESEND_API_KEY',
  'MAIL_FROM',
  'DIDIT_API_KEY',
  'DIDIT_WORKFLOW_ID',
  'DIDIT_WEBHOOK_SECRET',
  'SESSION_SECRET',
  'CRON_SECRET',
  'ADMIN_EMAILS',
  'ASSESSMENT_OPEN',
  'CONTACT_EMAIL',
  'AGENT_SECRET',
  'DEMO',
  'MOCK_EXTERNAL',
] as const;

export default defineConfig((ctx) => {
  const dev = ctx.mode === 'development';
  const env = Object.fromEntries(
    SERVER_VARS.map((name) => {
      const value = process.env[name];
      return [name, dev && value !== undefined ? bindings.text(value) : bindings.secret()];
    }),
  );
  return {
    worker: {
      name: 'palecx-app',
      compatibilityDate: '2026-12-01',
      compatibilityFlags: ['nodejs_compat'],
      env,
    },
  };
});
