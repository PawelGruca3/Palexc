import { handleFrame } from '../../../server/assessment';
import { route } from '../../../server/route';

export const prerender = false;

export const GET = route(handleFrame);
