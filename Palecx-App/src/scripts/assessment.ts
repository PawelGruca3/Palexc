import { emptyTyping, type Typing } from '../lib/typing';
import type { PublicTest } from '../server/tests-catalog';
import { postJson, setLoading } from './form-kit';
import { askCamera, askScreen, canRecord, startRecorder, type Recorder } from './recorder';

// La pagina del test: consenso → fotocamera e schermo → compiti con la registrazione → inviato.
// Non c'è pausa: se la condivisione si ferma o la pagina si chiude, la prova è finita e la prossima ha altre domande.
const root = document.querySelector<HTMLElement>('[data-assessment]');
if (root) void init(root);

type TextKey = 'introLead' | 'camera' | 'cameraOn' | 'screen' | 'screenOn' | 'minutesLeft' | 'left' | 'task' | 'points' | 'confirm';

interface State {
  state: string;
  left: number;
  about: Record<string, string>;
  lang: string;
  minutes: number;
}

async function init(root: HTMLElement): Promise<void> {
  const text = JSON.parse(root.dataset.text!) as Record<TextKey, string>;
  const pageLang = document.documentElement.lang;
  const $ = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-${name}]`)!;
  const show = (view: string) => root.querySelectorAll<HTMLElement>('[data-view]').forEach((el) => (el.hidden = el.dataset.view !== view));
  const error = (name: string | null) => root.querySelectorAll<HTMLElement>('[data-err]').forEach((el) => (el.hidden = el.dataset.err !== name));
  const load = () => fetch('/api/assessment', { cache: 'no-store' }).catch(() => null);
  const showLeft = (left: number) => root.querySelectorAll('[data-left]').forEach((el) => (el.textContent = text.left.replace('{n}', String(left))));

  const res = await load();
  if (res?.status === 401) return show('openEmail');
  if (!res?.ok) return show('server');
  const { state, left, about, lang, minutes } = (await res.json()) as State;
  if (state === 'sent' || state === 'pass' || state === 'fail') return location.replace(root.dataset.done!); // l'attesa e l'esito stanno nella pagina di stato
  if (state === 'verify') return location.replace(root.dataset.verify!);
  if (state !== 'ready') return show(state);
  if (!canRecord()) return show('desktop');
  const language = new Intl.DisplayNames([pageLang], { type: 'language' }).of(lang) ?? lang;
  $('lead').textContent = text.introLead.replace('{about}', about[pageLang]!).replace('{minutes}', String(minutes)).replace('{language}', language);
  showLeft(left);
  show('setup');

  const consent = $<HTMLInputElement>('consent');
  const start = $<HTMLButtonElement>('start');
  const cameraButton = $<HTMLButtonElement>('camera');
  const screenButton = $<HTMLButtonElement>('screen');
  const preview = $<HTMLVideoElement>('preview');
  const form = $<HTMLFormElement>('test');
  const send = $<HTMLButtonElement>('send');
  let camera: MediaStreamTrack | null = null;
  let screen: MediaStreamTrack | null = null;
  let recorder: Recorder | null = null;
  let id = '';

  const live = (t: MediaStreamTrack | null) => t?.readyState === 'live';
  const refresh = () => {
    for (const [button, on, off] of [[cameraButton, text.cameraOn, text.camera], [screenButton, text.screenOn, text.screen]] as const) {
      const ok = live(button === cameraButton ? camera : screen);
      button.querySelector('.label')!.textContent = ok ? on : off;
      button.toggleAttribute('data-on', ok);
      button.disabled = ok;
    }
    start.disabled = !(live(camera) && live(screen));
  };
  /** Il bottone usato si spegne: chi naviga da tastiera passa al prossimo. */
  const focusNext = () => (live(camera) && live(screen) ? start : live(camera) ? screenButton : cameraButton).focus();

  cameraButton.addEventListener('click', async () => {
    error(null);
    try {
      camera = await askCamera();
      camera.addEventListener('ended', refresh);
      preview.srcObject = new MediaStream([camera]);
      preview.hidden = false;
    } catch {
      error('camera');
    }
    refresh();
    focusNext();
  });
  screenButton.addEventListener('click', async () => {
    error(null);
    try {
      screen = await askScreen();
      screen?.addEventListener('ended', refresh);
      if (!screen) error('whole');
      else {
        const video = $<HTMLVideoElement>('screen-preview');
        video.srcObject = new MediaStream([screen]);
        video.hidden = false;
      }
    } catch {
      error('screen');
    }
    refresh();
    focusNext();
  });
  consent.addEventListener('change', () => error(null));

  // La prova finisce qui: le domande spariscono e si dice quante prove restano.
  const interrupted = async () => {
    recorder = null;
    delete document.body.dataset.recording;
    form.replaceChildren();
    preview.srcObject = null;
    show('interrupted');
    $('interrupted-title').focus();
    window.scrollTo({ top: 0 });
    const next = (await (await load())?.json().catch(() => null)) as State | null;
    if (!next) {
      // Senza rete: si riprova quando torna, e quante prove restano non si sa.
      root.querySelectorAll('[data-left]').forEach((el) => (el.textContent = ''));
      $('again').hidden = false;
      return;
    }
    if (next.state !== 'ready' && next.state !== 'used_up') return location.reload(); // la consegna era arrivata: lo dice la pagina
    showLeft(next.left);
    $('again').hidden = next.left === 0;
    $('no-more').hidden = next.left > 0;
  };
  const interruptUrl = (by: string) => `/api/assessment/interrupt?id=${id}&by=${by}`;

  const typing: Record<string, Typing> = {};
  const extra = () => ({ answers: JSON.stringify(read(form)), typing: JSON.stringify(typing) });

  start.addEventListener('click', async () => {
    if (start.hasAttribute('data-loading')) return;
    if (!consent.checked) {
      error('consent');
      return consent.focus();
    }
    setLoading(start, true);
    const r = await postJson('/api/assessment/start', { consentRecording: true });
    setLoading(start, false);
    if (r.status === 409) return location.reload();
    if (!r.ok) return error('server');
    const answer = r.answer as { id: string; test: PublicTest };
    id = answer.id;
    renderTest(form, answer.test, text);
    trackTyping(form, typing);
    recorder = startRecorder(id, { screen: screen!, camera: camera! }, {
      extra,
      online: (ok) => {
        $('offline').hidden = ok;
        $('online').hidden = !ok;
      },
      ended: (by) => {
        if (by !== 'server') navigator.sendBeacon(interruptUrl(by));
        void interrupted();
      },
    });
    startClock($('clock'), answer.test.minutes * 60_000, text.minutesLeft, () => recorder && void submit());
    $('setup').hidden = true;
    $<HTMLVideoElement>('screen-preview').srcObject = null;
    $('work').hidden = false;
    document.body.dataset.recording = '';
    count();
    $('camera-slot').append(preview);
    void preview.play().catch(() => undefined);
    form.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  });

  // Chiudere o ricaricare la pagina interrompe la prova: prima il browser chiede conferma.
  window.addEventListener('beforeunload', (e) => recorder && e.preventDefault());
  window.addEventListener('pagehide', () => recorder && navigator.sendBeacon(interruptUrl('page')));

  const submit = async () => {
    if (send.hasAttribute('data-loading')) return;
    setLoading(send, true);
    // L'ultimo pezzo di registrazione prima, ma con la rete lenta le risposte non lo aspettano.
    await Promise.race([recorder?.flush(), new Promise((ok) => setTimeout(ok, 5000))]);
    const r = await postJson(`/api/assessment/submit?id=${id}`, { answers: read(form), typing });
    setLoading(send, false);
    if (!r.ok && r.status !== 409) return error('send');
    recorder?.stop();
    if (r.status === 409) return interrupted();
    recorder = null;
    location.assign(root.dataset.done!);
  };

  /** Quante risposte ci sono, nella colonna a destra. */
  const count = () => {
    const all = Object.values(read(form));
    const n = all.filter((v) => v.trim()).length;
    $('answered').textContent = `${n} / ${all.length}`;
    $('meter').style.setProperty('--done', String(n / all.length));
  };
  form.addEventListener('input', () => {
    $('confirm').hidden = true;
    count();
  });
  form.addEventListener('paste', (e) => recorder?.event('paste', e.clipboardData?.getData('text').slice(0, 500)));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const empty = Object.values(read(form)).filter((v) => !v.trim()).length;
    const confirm = $('confirm');
    if (empty && confirm.hidden) {
      confirm.textContent = text.confirm.replace('{n}', String(empty));
      confirm.hidden = false;
      return;
    }
    void submit();
  });
}

/** Tutte le domande, anche vuote. */
function read(form: HTMLFormElement): Record<string, string> {
  const data = new FormData(form);
  return Object.fromEntries((form.dataset.ids ?? '').split(' ').map((id) => [id, String(data.get(id) ?? '')]));
}

/** Conta come nasce ogni risposta scritta: battuto, incollato, cancellato, pause. Mai quali tasti. */
function trackTyping(form: HTMLFormElement, typing: Record<string, Typing>): void {
  const last: Record<string, number> = {};
  form.addEventListener('beforeinput', (e) => {
    const area = e.target;
    if (!(area instanceof HTMLTextAreaElement)) return;
    const t = (typing[area.name] ??= emptyTyping());
    const size = e.data?.length ?? e.dataTransfer?.getData('text').length ?? 0;
    if (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop') t.pasted += size;
    else if (e.inputType.startsWith('delete')) t.deleted += 1;
    else if (e.inputType === 'insertText' || e.inputType === 'insertLineBreak' || e.inputType === 'insertCompositionText') t.typed += 1;
    const gap = e.timeStamp - (last[area.name] ?? e.timeStamp);
    if (gap > 3000) t.pauses += 1;
    else t.activeMs += gap;
    last[area.name] = e.timeStamp;
  });
}

function startClock(el: HTMLElement, leftMs: number, label: string, timeUp: () => void): void {
  const end = Date.now() + leftMs;
  const timer = setInterval(tick, 1000);
  function tick() {
    const left = end - Date.now();
    el.textContent = label.replace('{n}', String(Math.max(0, Math.ceil(left / 60_000))));
    if (left > 0) return;
    clearInterval(timer);
    timeUp();
  }
  tick();
}

function renderTest(form: HTMLFormElement, test: PublicTest, text: { task: string; points: string }): void {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, content?: string) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (content !== undefined) node.textContent = content;
    return node;
  };
  const slot = form.querySelector<HTMLElement>('[data-tasks]')!;
  slot.lang = test.lang;
  form.dataset.ids = test.tasks.flatMap((t) => t.questions.map((q) => q.id)).join(' ');
  test.tasks.forEach((task, i) => {
    const section = el('section', 'task');
    const count = el('p', 'count', text.task.replace('{n}', String(i + 1)).replace('{total}', String(test.tasks.length)));
    count.lang = document.documentElement.lang;
    const material = el('div', 'material');
    material.append(...task.material.map((line) => (line.startsWith('```') ? el('pre', '', line.slice(4)) : el('p', '', line))));
    section.append(count, el('h2', 'solid', task.title), material);
    for (const q of task.questions) {
      const points = el('span', 'points', text.points.replace('{n}', String(q.points)));
      points.lang = document.documentElement.lang;
      if (q.options) {
        const group = el('fieldset', 'question');
        const legend = el('legend', '', q.prompt);
        legend.append(points);
        const choices = el('div', 'options');
        for (const o of q.options) {
          const label = el('label', 'choice');
          const input = el('input', '');
          Object.assign(input, { type: 'radio', name: q.id, value: o.id });
          label.append(input, el('span', '', o.label));
          choices.append(label);
        }
        group.append(legend, choices);
        section.append(group);
      } else {
        const field = el('div', 'question');
        const label = el('label', '', q.prompt);
        label.append(points);
        const area = el('textarea', 'input');
        Object.assign(area, { name: q.id, id: `q-${q.id}`, maxLength: 5000, rows: 6 });
        label.htmlFor = area.id;
        field.append(label, area);
        section.append(field);
      }
    }
    slot.append(section);
  });
}
