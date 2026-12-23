import { FIELDS, type Field } from '../lib/catalog';
import type { MapPerson, MapState, Phase } from '../server/admin';
import { BLUE, drawRing, drawSign, WHITE, type Point } from './sign';

// La mappa. Ogni persona è un puntino che viaggia: identità → test (la linea della sua materia) → agente →
// Argus → esito. Si muove solo ciò che sta succedendo: la luce corre dove c'è una persona o una lettura.
const POLL_MS = 2500;
const RED = '255,99,105';
/** Sotto questa larghezza il viaggio va dall'alto in basso (telefono, tablet in verticale). Uguale nel CSS della pagina. */
const TALL_BELOW = 720;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

type Curve = [Point, Point, Point, Point];
type End = 'pass' | 'you' | 'fail';
/** Tappe: 0 identità, 1 pronto, 2 dall'agente, 3 da Argus, 3.35 ha fatto il giro dell'occhio, 4 arrivato. */
const STOP: Record<Exclude<Phase, 'live' | 'interrupted'>, number> = { identity: 0, ready: 1, queued: 2, reading: 2, you: 4, pass: 4, fail: 4 };
const ROUND = 3.35;
const ARGUS_R = 44;
const LABEL_X = 34;

interface Dot {
  s: number;
  x: number;
  y: number;
  /** Quando l'abbiamo visto interrompersi: resta un attimo dov'era, poi torna all'inizio. */
  gone: number;
  phase: Phase;
}

const root = document.querySelector<HTMLElement>('[data-map]');
if (root) init(root);

function init(root: HTMLElement): void {
  const canvas = root.querySelector('canvas')!;
  const g = canvas.getContext('2d')!;
  const tip = root.querySelector<HTMLAnchorElement>('[data-tip]')!;
  const argusText = root.querySelector<HTMLElement>('[data-argus]')!;
  const labels = FIELDS.map((f) => root.querySelector<HTMLElement>(`[data-agent="${f}"]`)!);
  let state = JSON.parse(root.dataset.state!) as MapState;
  let W = 0;
  let H = 0;
  let tall = false;
  let hover: string | null = null;
  const dots = new Map<string, Dot>();
  /** Valori che salgono e scendono piano: quanto è acceso ogni agente, Argus, lo sguardo a riposo. */
  const eased = new Map<string, number>();
  const spin = FIELDS.map((_, i) => i * 0.7);
  let widths: number[] = [];
  let alarm = { until: 0, name: '' };
  const arrived: Record<End, number> = { pass: -9, you: -9, fail: -9 };

  // ---------- geografia ----------
  let home: Point[] = [];
  let gate: Point, waiting: Point, argus: Point, ends: Record<End, Point>;
  let rail = 0;
  const curve = (a: Point, b: Point, k = 0.5): Curve => [a, { x: a.x + (b.x - a.x) * k, y: a.y }, { x: b.x - (b.x - a.x) * k, y: b.y }, b];
  const drop = (a: Point, b: Point): Curve => [a, { x: a.x, y: (a.y + b.y) / 2 }, { x: b.x, y: (a.y + b.y) / 2 }, b];
  const on = ([a, b, c, d]: Curve, t: number): Point => {
    const u = 1 - t;
    const mix = (k: 'x' | 'y') => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k];
    return { x: mix('x'), y: mix('y') };
  };
  const inbound = (p: Point): Curve => {
    const end = { x: p.x - 26, y: p.y };
    return tall ? [{ x: gate.x - 28, y: gate.y }, { x: 4, y: gate.y }, { x: 4, y: p.y }, end] : curve({ x: gate.x + 28, y: gate.y }, end);
  };
  const outbound = (p: Point): Curve => {
    const from = { x: rail, y: p.y };
    return tall ? [from, { x: W - 2, y: p.y }, { x: W - 2, y: argus.y }, { x: argus.x + ARGUS_R + 4, y: argus.y }] : curve(from, { x: argus.x - ARGUS_R - 4, y: argus.y }, 0.55);
  };
  const last = (end: End): Curve => {
    const to = ends[end];
    return tall ? drop({ x: argus.x, y: argus.y + ARGUS_R + 4 }, { x: to.x, y: to.y - 20 }) : curve({ x: argus.x + ARGUS_R + 4, y: argus.y }, { x: to.x - 20, y: to.y });
  };
  /** Il giro intorno all'occhio, dall'ingresso all'uscita. */
  const roundArgus = (t: number): Point => {
    const angle = tall ? -t * Math.PI * 1.5 : Math.PI + t * Math.PI;
    return { x: argus.x + Math.cos(angle) * ARGUS_R, y: argus.y + Math.sin(angle) * ARGUS_R };
  };
  const place = (el: HTMLElement | null, x: number, y: number, centred = false) => {
    if (el) el.style.transform = `translate(${x}px, ${y}px)${centred ? ' translateX(-50%)' : ''}`;
  };
  const spot = (name: string) => root.querySelector<HTMLElement>(`[data-place="${name}"]`);

  function layout(): void {
    W = root.clientWidth;
    H = root.clientHeight;
    tall = W < TALL_BELOW;
    const scale = Math.min(2, devicePixelRatio);
    canvas.width = W * scale;
    canvas.height = H * scale;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    const n = FIELDS.length - 1;
    if (tall) {
      gate = { x: W / 2, y: 40 };
      waiting = { x: W / 2 + 84, y: 40 };
      home = FIELDS.map((_, i) => ({ x: Math.min(120, W * 0.3), y: 150 + i * 42 }));
      argus = { x: W / 2, y: 960 };
      ends = { pass: { x: W * 0.17, y: 1110 }, you: { x: W * 0.5, y: 1110 }, fail: { x: W * 0.83, y: 1110 } };
    } else {
      gate = { x: 64, y: H / 2 };
      waiting = { x: 64, y: H / 2 - 78 };
      home = FIELDS.map((_, i) => ({ x: W * 0.33 + Math.sin((i / n) * Math.PI * 2 - 0.5) * W * 0.035, y: 52 + (i * (H - 104)) / n }));
      argus = { x: W * 0.77, y: H / 2 };
      ends = { pass: { x: W - 56, y: H * 0.2 }, you: { x: W - 56, y: H * 0.5 }, fail: { x: W - 56, y: H * 0.8 } };
    }
    place(spot('identity'), gate.x, gate.y + 30, true);
    place(spot('argus'), argus.x, tall ? argus.y - 98 : argus.y + 56, true);
    for (const k of ['pass', 'you', 'fail'] as const) place(spot(k), ends[k].x, ends[k].y + 28, true);
    measure();
  }
  /** Le linee verso Argus partono tutte dallo stesso filo, appena dopo il nome più lungo. */
  function measure(): void {
    widths = labels.map((el) => el.offsetWidth);
    rail = Math.max(...home.map((p, i) => p.x + LABEL_X + widths[i]!)) + 14;
  }

  // ---------- disegno ----------
  const line = (c: Curve, colour: string, from?: Point) => {
    g.beginPath();
    g.moveTo((from ?? c[0]).x, (from ?? c[0]).y);
    if (from) g.lineTo(c[0].x, c[0].y);
    g.bezierCurveTo(c[1].x, c[1].y, c[2].x, c[2].y, c[3].x, c[3].y);
    g.strokeStyle = colour;
    g.lineWidth = 1;
    g.stroke();
  };
  /** Un riflesso che corre lungo la linea. */
  const shine = (c: Curve, t: number, from?: Point) => {
    if (still) return;
    g.setLineDash([54, 640]);
    g.lineDashOffset = -(t * 210) % 694;
    line(c, `rgba(${WHITE},0.85)`, from);
    g.setLineDash([]);
  };
  const ring = (p: Point, r: number, colour: string, width = 1.25, from = 0, to = Math.PI * 2) => drawRing(g, p, r, colour, width, from, to);

  function eye(t: number, lit: number, red: number, look: Point | null): void {
    const { x, y } = argus;
    const colour = red > 0.05 ? RED : lit > 0.1 ? BLUE : WHITE;
    for (let k = 0; k < 5; k++) {
      const from = (k / 5) * Math.PI * 2 + (still ? 0 : t * (lit > 0.1 ? 0.5 : 0.06));
      ring(argus, ARGUS_R, `rgba(${colour},${0.18 + 0.7 * Math.max(lit, red)})`, 3 + red * 1.5, from, from + 1.02);
    }
    // Ogni tanto sbatte la palpebra.
    const blink = still ? 1 : Math.min(1, Math.abs(((t + 1.3) % 5.2) - 0.09) / 0.09);
    const h = 17 * blink;
    g.beginPath();
    g.moveTo(x - 27, y);
    g.quadraticCurveTo(x, y - h * 2, x + 27, y);
    g.quadraticCurveTo(x, y + h * 2, x - 27, y);
    g.strokeStyle = `rgba(${WHITE},0.9)`;
    g.lineWidth = 1.5;
    g.stroke();
    if (blink < 0.35) return;
    const d = look ? Math.hypot(look.x - x, look.y - y) || 1 : 1;
    const pupil = { x: look ? x + ((look.x - x) / d) * 9 : x, y: look ? y + ((look.y - y) / d) * 4 : y };
    ring(pupil, 9, `rgba(${colour},1)`, 2.5);
    g.beginPath();
    g.arc(pupil.x, pupil.y, 3, 0, Math.PI * 2);
    g.fillStyle = `rgba(${colour},1)`;
    g.fill();
  }

  function station(p: Point, colour: string, icon: number[][], since = 9): void {
    // Un cerchio solo, che si apre quando arriva qualcuno.
    if (since < 0.6 && !still) ring(p, 20 + (since / 0.6) * 24, `rgba(${colour},${1 - since / 0.6})`, 2);
    ring(p, 20, `rgba(${colour},0.75)`, 1.5);
    g.beginPath();
    for (const path of icon) for (let k = 0; k < path.length; k += 2) (k ? g.lineTo : g.moveTo).call(g, p.x + path[k]!, p.y + path[k + 1]!);
    g.strokeStyle = `rgba(${colour},1)`;
    g.lineWidth = 1.75;
    g.lineCap = g.lineJoin = 'round';
    g.stroke();
    g.lineCap = 'butt';
  }

  /** Quanti sono in ogni posto, dall'ultimo fotogramma: più sono, più si fanno piccoli e vicini. */
  let crowds = new Map<string, number>();
  const gapOf = (key: string) => Math.min(12, 38 / Math.sqrt((crowds.get(key) ?? 1) + 0.6));
  /** Molti nello stesso posto: si dispongono a spirale, come i semi di un girasole. */
  const seed = (i: number, key: string): Point => {
    const r = gapOf(key) * Math.sqrt(i + 0.6);
    return { x: Math.cos(i * 2.399963) * r, y: Math.sin(i * 2.399963) * r };
  };
  const inEye = (d: Dot | undefined) => d !== undefined && d.s > 2.9 && d.s < ROUND;
  const endOf = (p: MapPerson): End => (p.phase === 'pass' || p.phase === 'fail' ? p.phase : 'you');

  function where(p: MapPerson, s: number, nth: number, t: number, agent: Point, lit: number): Point {
    if (s <= 1) {
      const o = seed(nth, 'gate');
      return { x: waiting.x + o.x, y: waiting.y + o.y };
    }
    if (s < 1.98) return on(inbound(agent), s - 1);
    if (s <= 2.02) {
      // Chi viene letto dondola a sinistra del segno; la coda gli lascia il posto.
      const swing = Math.PI + Math.sin(t * 1.4) * 0.6;
      if (p.phase === 'reading') return { x: agent.x + Math.cos(swing) * 38, y: agent.y + Math.sin(swing) * 38 };
      return { x: agent.x - 38 - lit * 24 - nth * 15, y: agent.y };
    }
    if (s < 3) {
      // Prima dritto dietro il nome, poi la curva verso Argus.
      const k = s - 2;
      return k < 0.35 ? { x: agent.x + ((rail - agent.x) * k) / 0.35, y: agent.y } : on(outbound(agent), (k - 0.35) / 0.65);
    }
    if (s < ROUND) return roundArgus((s - 3) / (ROUND - 3));
    if (s < 3.99) return on(last(endOf(p)), (s - ROUND) / (4 - ROUND));
    const o = seed(nth, endOf(p));
    return { x: ends[endOf(p)].x + o.x, y: ends[endOf(p)].y - 60 + o.y };
  }

  let before = performance.now();
  function frame(nowMs: number): void {
    const dt = Math.min(0.05, (nowMs - before) / 1000);
    before = nowMs;
    const now = nowMs / 1000;
    const t = still ? 0 : now;
    const ease = (key: string, to: number, speed = 4) => {
      const v = still ? to : (eased.get(key) ?? 0) + (to - (eased.get(key) ?? 0)) * Math.min(1, dt * speed);
      eased.set(key, v);
      return v;
    };
    const busy = new Set(state.people.filter((p) => p.phase === 'reading').map((p) => p.field));
    const taking = new Set(state.people.filter((p) => p.phase === 'live').map((p) => p.field));
    const idle = !busy.size && !taking.size;

    // Chi legge cresce, e i vicini gli fanno posto.
    const lit = FIELDS.map((f) => ease(f, busy.has(f) ? 1 : 0));
    // Lo spazio totale non cambia: chi legge ne prende quasi il doppio e gli altri si stringono, senza mai toccarsi.
    const room = lit.map((l) => 1 + l * 0.9);
    const down = room.map((_, i) => room.slice(1, i + 1).reduce((sum, r, k) => sum + (r + room[k]!) / 2, 0));
    const [top, bottom] = [home[0]!.y, home.at(-1)!.y];
    const pos = home.map((p, i) => ({ x: p.x, y: top + ((bottom - top) * down[i]!) / down.at(-1)! }));
    const agentOf = (f: Field) => pos[FIELDS.indexOf(f)]!;
    const glow = (f: Field) => lit[FIELDS.indexOf(f)]!;
    let landed = false;
    // A riposo Argus dà un'occhiata a un agente alla volta.
    const glance = idle && !still ? (Math.floor(now / 2.4) * 7) % FIELDS.length : -1;
    const peek = FIELDS.map((_, i) => ease(`peek${i}`, i === glance && now % 2.4 < 1.2 ? 1 : 0, 6));

    // ---- prima si muovono tutti
    const groups = new Map<string, number>();
    // Davanti all'occhio si passa uno alla volta: chi arriva aspetta, così Argus giudica sempre chi si vede.
    // E finché l'allarme di uno è acceso, nessun altro gli passa davanti.
    let turning = state.people.find((p) => inEye(dots.get(p.id)))?.id ?? (now < alarm.until ? 'alarm' : null);
    const drawn = state.people.map((p) => {
      const old = dots.get(p.id);
      const me: Dot = old ?? { s: -1, x: 0, y: 0, gone: -99, phase: p.phase };
      if (old && p.phase === 'interrupted' && old.phase !== 'interrupted') me.gone = now;
      me.phase = p.phase;
      const to = p.phase === 'live' ? 1.1 + p.progress * 0.8 : p.phase === 'interrupted' ? (now - me.gone < 6 ? me.s : 1) : STOP[p.phase];
      if (!old || still) me.s = to;
      else {
        const from = me.s;
        const speed = from >= 3 && from < ROUND ? 0.35 : Math.min(0.6, 0.12 + Math.abs(to - from));
        me.s += Math.sign(to - from) * Math.min(Math.abs(to - from), dt * speed);
        if (inEye(me) && turning && turning !== p.id) me.s = from;
        else if (inEye(me)) turning = p.id;
        if (from < 3 && me.s >= 3 && p.risk === 'high') alarm = { until: now + 2.5, name: p.name };
        if (from < 3.99 && me.s >= 3.99) {
          arrived[endOf(p)] = now;
          landed = true;
        }
      }
      const key = me.s <= 1 ? 'gate' : me.s >= 3.99 ? endOf(p) : Math.abs(me.s - 2) <= 0.02 ? `${p.field}${p.phase}` : p.id;
      const nth = groups.get(key) ?? 0;
      groups.set(key, nth + 1);
      const goal = where(p, me.s, nth, t, agentOf(p.field), glow(p.field));
      // Sempre un movimento morbido, anche quando cambia posto nel gruppo.
      const k = !old || still ? 1 : Math.min(1, dt * 10);
      me.x += (goal.x - me.x) * k;
      me.y += (goal.y - me.y) * k;
      dots.set(p.id, me);
      return { p, me, crowd: key };
    });
    crowds = groups;
    if (landed) tally();
    const checked = drawn.find((d) => inEye(d.me)) ?? null;
    const readings = drawn.filter((d) => d.p.phase === 'reading');
    const watched = checked ?? readings[0] ?? drawn.find((d) => d.me.s > 2.02 && d.me.s < 3) ?? null;

    // ---- poi si disegna: aloni, linee, segni, persone
    g.clearRect(0, 0, W, H);
    const quiet = 1 - Math.max(0, ...lit) * 0.4;
    pos.forEach((p, i) => {
      if (lit[i]! < 0.02) return;
      const halo = g.createRadialGradient(p.x, p.y, 6, p.x, p.y, 90);
      halo.addColorStop(0, `rgba(${BLUE},${0.46 * lit[i]!})`);
      halo.addColorStop(0.55, `rgba(${BLUE},${0.1 * lit[i]!})`);
      halo.addColorStop(1, `rgba(${BLUE},0)`);
      g.fillStyle = halo;
      g.fillRect(p.x - 90, p.y - 90, 180, 180);
    });
    pos.forEach((p, i) => {
      const walked = taking.has(FIELDS[i]!);
      const l = lit[i]!;
      const start = { x: p.x + LABEL_X + l * 18 + widths[i]! + 8, y: p.y };
      line(inbound(p), walked ? `rgba(${BLUE},0.55)` : `rgba(${WHITE},${0.13 * quiet})`);
      line(outbound(p), l > 0.05 ? `rgba(${BLUE},${0.15 + l * 0.45})` : `rgba(${WHITE},${0.13 * quiet})`, start);
      if (walked) shine(inbound(p), t + i * 0.7);
      if (l > 0.5) shine(outbound(p), t + i * 0.7, start);
      place(labels[i]!, p.x + LABEL_X + l * 18, p.y - 20);
    });
    for (const k of ['pass', 'you', 'fail'] as const) line(last(k), `rgba(${WHITE},0.18)`);

    station(gate, WHITE, [[-9, -6, 9, -6, 9, 6, -9, 6, -9, -6], [-5, 2, -5, -2, -2, -2, -2, 2, -5, 2], [2, -2, 6, -2], [2, 2, 6, 2]]);
    station(ends.pass, BLUE, [[-7, 0, -2, 5, 7, -5]], now - arrived.pass);
    station(ends.you, WHITE, [[0, -7, 0, 2], [0, 6, 0, 6.5]], now - arrived.you);
    station(ends.fail, RED, [[-5, -5, 5, 5], [5, -5, -5, 5]], now - arrived.fail);

    pos.forEach((p, i) => {
      const l = lit[i]!;
      spin[i] = spin[i]! + (still ? 0 : dt * 1.3 * l);
      const r = 13 + l * 12;
      drawSign(g, p, i, { r, lit: l, peek: peek[i], turn: spin[i]! + (still ? 0 : Math.sin(t * 0.5 + i) * 0.35 * (1 - l)) });
      if (l > 0.05) ring(p, r + 6, `rgba(${BLUE},${l})`, 1.75, t * 2.4, t * 2.4 + 1.9);
    });
    const red = ease('red', now < alarm.until - 0.7 ? 1 : 0, 7);
    eye(now, ease('argus', watched ? 1 : 0), red, watched?.me ?? (glance >= 0 ? pos[glance]! : null));
    say(argusText, now < alarm.until ? `High AI risk: ${alarm.name}` : watched ? checked ? (checked.p.unread ? `Could not read ${checked.p.name}` : `Checked ${checked.p.name}`) : `Reading ${watched.p.name}${readings.length > 1 ? ` and ${readings.length - 1} more` : ''}` : 'Looks for text written by AI');
    argusText.classList.toggle('bad', now < alarm.until);

    for (const { p, me, crowd } of drawn) {
      const size = crowd === p.id ? 9.5 : Math.min(9.5, gapOf(crowd) * 0.85);
      const r = hover === p.id ? 12 : size;
      const active = p.phase === 'live' || p.phase === 'reading';
      const colour = p.phase === 'fail' || p.phase === 'interrupted' ? RED : active || p.phase === 'pass' ? BLUE : WHITE;
      const beat = (t * 0.8 + me.x) % 1;
      if (p.phase === 'live' && !still) ring(me, r + 2 + beat * 9, `rgba(${BLUE},${0.5 * (1 - beat)})`);
      g.beginPath();
      g.arc(me.x, me.y, r, 0, Math.PI * 2);
      g.fillStyle = active ? `rgb(${BLUE})` : '#0e0f11';
      g.fill();
      ring(me, r, `rgba(${colour},${colour === WHITE ? 0.6 : 1})`, 1.5);
      if (r < 7.5) continue; // le iniziali non ci stanno
      g.fillStyle = active ? '#000' : '#fff';
      g.font = '600 8.5px Inter, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(p.initials, me.x, me.y + 0.5);
    }
    if (hover) moveTip();
    if (!still) requestAnimationFrame(frame);
  }

  // ---------- mouse e dito: chi è, cosa sta facendo, e il suo schermo in diretta ----------
  const nearest = (e: PointerEvent | MouseEvent) => {
    const box = canvas.getBoundingClientRect();
    let best: string | null = null;
    let d = 16;
    for (const [id, p] of dots) {
      const far = Math.hypot(p.x - (e.clientX - box.left), p.y - (e.clientY - box.top));
      if (far < d) [best, d] = [id, far];
    }
    return best;
  };
  function moveTip(): void {
    const p = dots.get(hover!)!;
    const x = Math.min(W - tip.offsetWidth - 8, Math.max(8, p.x - tip.offsetWidth / 2));
    const y = p.y - tip.offsetHeight - 20;
    place(tip, x, y < 0 ? p.y + 20 : y);
  }
  function fillTip(): void {
    const p = state.people.find((q) => q.id === hover);
    tip.hidden = !p;
    canvas.style.cursor = p ? 'pointer' : '';
    if (!p) return void (hover = null);
    tip.querySelector('[data-tip-name]')!.textContent = p.name;
    tip.querySelector('[data-tip-line]')!.textContent = p.line;
    for (const k of ['screen', 'camera'] as const) {
      const img = tip.querySelector<HTMLImageElement>(`[data-${k}]`)!;
      if (p.frames) img.src = p.frames[k];
      else img.removeAttribute('src');
    }
    moveTip();
  }
  const point = (id: string | null) => {
    if (id === hover) return;
    hover = id;
    fillTip();
    if (still) requestAnimationFrame(frame);
  };
  canvas.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && point(nearest(e)));
  canvas.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && point(null));
  canvas.addEventListener('click', (e) => {
    const id = nearest(e);
    // Col dito il primo tocco dice chi è, il secondo apre.
    if (id && id === hover) location.assign(state.people.find((q) => q.id === id)!.href);
    else point(id);
  });

  // ---------- testi ----------
  const say = (el: Element, text: string) => {
    if (el.textContent !== text) el.textContent = text;
  };
  const feed = document.querySelector<HTMLOListElement>('[data-feed]')!;
  let known: Set<string> | null = null;
  /** I numeri sotto gli esiti contano chi è arrivato, non chi è ancora per strada. */
  function tally(): void {
    for (const k of ['pass', 'you', 'fail'] as const) {
      const here = state.people.filter((p) => p.phase === k && (dots.get(p.id)?.s ?? 4) >= 3.99).length;
      say(root.querySelector(`[data-count-of="${k}"]`)!, String(here));
    }
  }
  function words(): void {
    for (const [k, v] of Object.entries(state.stats)) say(document.querySelector(`[data-stat="${k}"]`)!, String(v));
    const count = (...ph: Phase[]) => state.people.filter((p) => ph.includes(p.phase)).length;
    const stopped = count('interrupted');
    say(root.querySelector('[data-count-of="identity"]')!, `${count('ready')} ready${stopped ? `, ${stopped} stopped` : ''}${count('identity') ? `, ${count('identity')} not verified` : ''}`);
    tally();
    root.toggleAttribute('data-reading', count('reading') > 0);
    FIELDS.forEach((f, i) => {
      const doing = labels[i]!.querySelector<HTMLElement>('[data-doing]')!;
      const here = state.people.filter((p) => p.field === f);
      const reading = here.find((p) => p.phase === 'reading');
      const taking = here.filter((p) => p.phase === 'live').length;
      const queued = here.filter((p) => p.phase === 'queued').length;
      labels[i]!.toggleAttribute('data-busy', Boolean(reading));
      labels[i]!.toggleAttribute('data-active', Boolean(reading || queued || taking));
      say(doing, reading ? `Reading ${reading.name}` : queued ? `${queued} waiting` : taking ? `${taking} taking the test` : doing.dataset.idle!);
    });
    measure();
    say(document.querySelector('[data-day]')!, state.day);
    const key = (f: MapState['feed'][number]) => f.at + f.text;
    feed.replaceChildren(
      ...state.feed.map((f) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        const time = document.createElement('time');
        const text = document.createElement('span');
        const mark = document.createElement('b');
        a.href = f.href;
        time.textContent = f.at;
        mark.textContent = f.mark;
        mark.className = f.tone;
        const [left = '', right = ''] = f.mark ? f.text.split(f.mark) : [f.text];
        text.append(left, mark, right);
        a.append(time, text);
        li.append(a);
        if (known && !known.has(key(f))) li.dataset.new = '';
        return li;
      }),
    );
    known = new Set(state.feed.map(key));
  }

  async function poll(): Promise<void> {
    const res = document.hidden ? null : await fetch('/api/admin/map', { cache: 'no-store' }).catch(() => null);
    if (res?.ok) {
      state = (await res.json()) as MapState;
      const ids = new Set(state.people.map((p) => p.id));
      for (const id of dots.keys()) if (!ids.has(id)) dots.delete(id);
      words();
      if (hover) fillTip();
      if (still) requestAnimationFrame(frame);
    }
    setTimeout(poll, POLL_MS);
  }

  new ResizeObserver(() => {
    layout();
    if (still) requestAnimationFrame(frame);
  }).observe(root);
  layout();
  words();
  void document.fonts.ready.then(measure); // i nomi cambiano larghezza quando arriva il carattere
  requestAnimationFrame(frame);
  setTimeout(poll, POLL_MS);
}
