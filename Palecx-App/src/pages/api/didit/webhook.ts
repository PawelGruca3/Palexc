import { handleDiditWebhook } from '../../../server/handlers';
import { route } from '../../../server/route';

export const prerender = false;

export const POST = route(handleDiditWebhook);
