import { handleReview } from '../../../server/assessment';
import { route } from '../../../server/route';

export const prerender = false;

export const POST = route(handleReview);
