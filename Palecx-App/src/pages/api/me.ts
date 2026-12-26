import { handleMe } from '../../server/handlers';
import { route } from '../../server/route';

export const prerender = false;

export const GET = route(handleMe);
