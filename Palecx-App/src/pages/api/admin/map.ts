import type { APIRoute } from 'astro';
import { adminPage, mapState } from '../../../server/admin';
import { json } from '../../../server/http';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  const ctx = await adminPage(request);
  if (!ctx) return json({ error: 'not_found' }, 404);
  return json(mapState(ctx.people, ctx.tests, ctx.now));
};
