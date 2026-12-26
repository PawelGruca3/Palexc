// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

// Lingue e rotte le gestiamo noi in src/i18n/routes.ts: niente opzione `i18n` di Astro.
export default defineConfig({
  site: process.env.PUBLIC_SITE_URL ?? 'http://localhost:4321',
  output: 'static',
  trailingSlash: 'ignore',
  devToolbar: { enabled: false }, // aggiunge elementi alla pagina in dev e falsa i test
  session: false, // non usiamo le sessioni di Astro: niente KV su Cloudflare
  adapter: cloudflare({ imageService: 'compile', prerenderEnvironment: 'node' }),
});
