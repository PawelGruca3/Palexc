import { handleNextJob } from '../../../server/assessment';
import { route } from '../../../server/route';

export const prerender = false;

export const POST = route(handleNextJob);
