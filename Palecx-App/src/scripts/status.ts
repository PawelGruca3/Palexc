import { statusView, type MeSummary } from '../lib/status';

// La pagina di stato: legge /api/me e /api/assessment e muove anello e percorso. Finché qualcosa è in corso
// (verifica d'identità, agenti che leggono) si aggiorna da sola.
interface Me extends MeSummary {
  referralCode: string | null;
  verifiedReferrals: number;
}
interface Test {
  state: 'closed' | 'ready' | 'used_up' | 'sent' | 'pass' | 'fail';
  reason: string | null;
  agent?: string;
}

/** Come sta il passo su cui ci si trova. */
type Now = 'now' | 'todo' | 'refused' | 'closed' | 'usedUp';

const STAGES = 5;
const ID_WAIT_MS = 10_000;
const AGENTS_WAIT_MS = 4000;
const SLOW_AFTER_MS = 120_000;

const root = document.querySelector<HTMLElement>('[data-status]');
if (root) init(root);

function init(root: HTMLElement): void {
  const titles = JSON.parse(root.dataset.titles!) as Record<string, string>;
  const words = JSON.parse(root.dataset.words!) as Record<'done' | 'waiting' | 'pass' | 'fail' | Now, string>;
  const $ = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const started = Date.now();
  let shown = '';

  const only = (attr: 'msg' | 'view', name: string) => {
    $('loading-msg').hidden = true;
    root.querySelectorAll<HTMLElement>(`[data-${attr}]`).forEach((el) => (el.hidden = el.dataset[attr] !== name));
  };

  /** `at` = il passo in corso (0-4), 5 quando è tutto finito. */
  const draw = (at: number, o: { now?: Now; end?: 'pass' | 'fail'; agent?: string } = {}) => {
    const now = o.now ?? 'now';
    const bad = now === 'refused' || now === 'usedUp';
    const kind = (i: number) => (i < at ? (o.end === 'fail' && i === STAGES - 1 ? 'bad' : 'done') : i === at && now !== 'closed' ? (bad ? 'bad' : 'now') : '');
    const progress = $('progress');
    progress.hidden = false;
    if (o.end) progress.dataset.end = o.end;
    root.querySelectorAll<SVGElement>('[data-seg]').forEach((seg, i) => (seg.dataset.is = kind(i)));
    root.querySelectorAll<HTMLElement>('[data-stage]').forEach((li, i) => {
      if (kind(i)) li.dataset.is = kind(i);
      li.toggleAttribute('data-scan', i === at && now === 'now');
      const state = i === STAGES - 1 && o.end ? words[o.end] : i < at ? words.done : i === at ? words[now] : words.waiting;
      li.querySelector('[data-state]')!.textContent = state;
      const note = li.querySelector<HTMLElement>('[data-note]');
      if (note?.dataset.note!.includes('{agent}')) {
        note.hidden = !o.agent;
        note.textContent = note.dataset.note!.replace('{agent}', o.agent ?? '');
      }
    });
    $('stage-name').textContent = o.end ? words[o.end] : root.querySelectorAll<HTMLElement>('[data-stage]')[at]!.dataset.name!;
    countTo($('pct'), (at * 100) / STAGES);
  };

  const show = (view: string) => {
    only('view', view);
    $('title').textContent = titles[view] ?? '';
    shown = view;
  };

  const load = async (): Promise<void> => {
    const res = await fetch('/api/me', { cache: 'no-store' }).catch(() => null);
    if (res?.status === 401) return only('msg', 'openEmail');
    if (!res?.ok) return only('msg', 'server');
    const me = (await res.json()) as Me;
    const id = statusView(me);
    if (id !== 'approved') {
      show(id === 'pending' ? 'checking' : id);
      $('resume').hidden = id !== 'pending';
      const waiting = id === 'pending' || id === 'checking';
      draw(1, { now: waiting ? 'now' : id === 'start' ? 'todo' : 'refused' });
      if (!waiting) return;
      if (Date.now() - started > SLOW_AFTER_MS) $('slow').hidden = false;
      else setTimeout(load, ID_WAIT_MS);
      return;
    }
    renderInvite(root, me);
    await loadTest();
  };

  const loadTest = async (): Promise<void> => {
    const test = (await (await fetch('/api/assessment', { cache: 'no-store' }).catch(() => null))?.json().catch(() => null)) as Test | null;
    if (!test) return shown ? void setTimeout(loadTest, AGENTS_WAIT_MS) : only('msg', 'server');
    if (test.state !== shown) show(test.state);
    if (test.state === 'pass' || test.state === 'fail') {
      $('reason').textContent = test.reason;
      $('reason').hidden = !test.reason;
      return draw(STAGES, { end: test.state, agent: test.agent });
    }
    draw(test.state === 'sent' ? 3 : 2, { now: ({ sent: 'now', ready: 'todo', closed: 'closed', used_up: 'usedUp' } as const)[test.state], agent: test.agent });
    if (test.state === 'sent') setTimeout(loadTest, AGENTS_WAIT_MS);
  };
  void load();
}

/** Il numero nell'anello sale fino al valore nuovo. */
function countTo(el: HTMLElement, to: number): void {
  const from = Number(el.textContent);
  if (from === to) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return void (el.textContent = String(to));
  const t0 = performance.now();
  const step = (t: number) => {
    const k = Math.min(1, (t - t0) / 900);
    el.textContent = String(Math.round(from + (to - from) * (1 - (1 - k) ** 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function renderInvite(root: HTMLElement, me: Me): void {
  root.querySelector<HTMLElement>('[data-invite-slot]')!.hidden = false;
  const box = root.querySelector<HTMLElement>('[data-invite]')!;
  const input = box.querySelector<HTMLInputElement>('[data-invite-link]')!;
  const copy = box.querySelector<HTMLButtonElement>('[data-invite-copy]')!;
  const share = box.querySelector<HTMLButtonElement>('[data-invite-share]')!;
  const live = box.querySelector<HTMLElement>('[data-invite-live]')!;
  const link = `${box.dataset.base}?ref=${me.referralCode ?? ''}`;
  input.value = link;
  box.querySelector('[data-invite-count]')!.textContent = (box.dataset.count ?? '{n}').replace('{n}', String(me.verifiedReferrals));
  if (box.dataset.ready) return;
  box.dataset.ready = '';

  const copyLabel = copy.textContent ?? '';
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // Niente appunti (pagina non sicura o permesso negato): il link resta selezionato da copiare a mano.
      input.focus();
      input.select();
      return;
    }
    copy.textContent = box.dataset.copied ?? copyLabel;
    live.textContent = box.dataset.copied ?? '';
    window.setTimeout(() => {
      copy.textContent = copyLabel;
      live.textContent = '';
    }, 2000);
  });
  input.addEventListener('focus', () => input.select());

  if (typeof navigator.share === 'function') {
    share.hidden = false;
    share.addEventListener('click', () => {
      void navigator.share({ url: link }).catch(() => undefined);
    });
  }
}
