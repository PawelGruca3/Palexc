import type { APIRoute } from 'astro';
import { getEnv } from './env';
import type { Handler } from './handlers';
import { json } from './http';
import { makeServices } from './services';

/** Collega un handler puro a un endpoint Astro: variabili, servizi, ora e un 500 pulito se qualcosa esplode. */
export function route(handler: Handler): APIRoute {
  return async ({ request }) => {
    try {
      const env = getEnv();
      return await handler(request, makeServices(env), env, new Date());
    } catch (err) {
      console.error('api error', err instanceof Error ? err.message : err);
      return json({ error: 'server' }, 500);
    }
  };
}
