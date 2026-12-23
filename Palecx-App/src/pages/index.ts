import type { APIRoute } from 'astro';
import { pathFor, pickLocale } from '../i18n/routes';

// La radice manda all'iscrizione nella lingua del browser (Accept-Language), inglese se non la conosciamo.
export const prerender = false;

export const GET: APIRoute = ({ request }) =>
  new Response(null, {
    status: 302,
    headers: {
      location: pathFor('join', pickLocale(request.headers.get('accept-language'))),
      vary: 'Accept-Language',
      'cache-control': 'private, no-store',
    },
  });
