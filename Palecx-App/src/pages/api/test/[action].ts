import type { APIRoute } from 'astro';
import { getEnv } from '../../../server/env';
import { handleTestAction } from '../../../server/handlers';
import { json } from '../../../server/http';
import { makeServices } from '../../../server/services';

export const prerender = false;

const run: APIRoute = async ({ request, params }) => {
  const env = getEnv();
  if (!env.mock) return json({ error: 'not_found' }, 404);
  return handleTestAction(request, makeServices(env), env, new Date(), params.action ?? '');
};

export const GET = run;
export const POST = run;
