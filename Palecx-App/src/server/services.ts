import { mockDidit, realDidit, type Didit } from './didit';
import type { Env } from './env-schema';
import { memoryMailer, resendMailer, type Mailer, type OutgoingMail } from './mail';
import type { Store } from './store';
import { MemoryStore } from './store-memory';
import { supabaseStore } from './store-supabase';
import { verifyTurnstile, type TurnstileCheck } from './turnstile';

export interface Services {
  store: Store;
  turnstile: TurnstileCheck;
  mail: Mailer;
  didit: Didit;
  /** Solo con MOCK_EXTERNAL=1: le email "inviate". */
  sentMail: (OutgoingMail & { sentAt: Date })[];
}

// Con MOCK_EXTERNAL=1 lo store e la posta finta sono unici per processo, così le richieste
// successive dei test vedono gli stessi dati. Stanno su globalThis perché in `astro dev` il runner
// di Vite può valutare questo modulo più volte (una per grafo di import degli endpoint).
interface MockState {
  store: MemoryStore;
  outbox: (OutgoingMail & { sentAt: Date })[];
}
const g = globalThis as typeof globalThis & { __palecxMock?: MockState };
const mock = (g.__palecxMock ??= { store: new MemoryStore(), outbox: [] });
const mockStore = mock.store;
const mockOutbox = mock.outbox;

export function makeServices(env: Env): Services {
  if (env.mock) {
    return {
      // Con le chiavi in .dev.vars (npm run demo) database e verifica sono quelli veri; il resto resta finto.
      store: env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY ? supabaseStore(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY) : mockStore,
      turnstile: async (token) => token !== '' && token !== 'fail',
      mail: memoryMailer(mockOutbox),
      didit: env.DIDIT_API_KEY && env.DIDIT_WORKFLOW_ID ? realDidit(env.DIDIT_API_KEY, env.DIDIT_WORKFLOW_ID) : mockDidit(env.PUBLIC_SITE_URL),
      sentMail: mockOutbox,
    };
  }
  return {
    store: supabaseStore(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY),
    turnstile: (token, ip) => verifyTurnstile(token, ip, env.TURNSTILE_SECRET),
    mail: resendMailer(env.RESEND_API_KEY, env.MAIL_FROM),
    didit: realDidit(env.DIDIT_API_KEY, env.DIDIT_WORKFLOW_ID),
    sentMail: [],
  };
}
