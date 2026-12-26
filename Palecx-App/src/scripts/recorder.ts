import { BEAT_MS, SILENCE_MS, type EventKind } from '../lib/recording';

// Registratore del test: ogni 5 secondi una foto dello schermo e una della webcam, più gli eventi.
// Solo Chrome ed Edge da computer: sono gli unici che dicono se è condiviso lo schermo intero
// (displaySurface) e che danno le foto anche quando la scheda è nascosta (ImageCapture).

interface FrameGrabber {
  grabFrame(): Promise<ImageBitmap>;
}
declare global {
  interface Window {
    ImageCapture?: new (track: MediaStreamTrack) => FrameGrabber;
  }
}

export const canRecord = (): boolean => Boolean(window.ImageCapture) && typeof navigator.mediaDevices?.getDisplayMedia === 'function';

export async function askCamera(): Promise<MediaStreamTrack> {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
  return stream.getVideoTracks()[0]!;
}

/** null = ha condiviso una finestra o una scheda, non lo schermo intero. */
export async function askScreen(): Promise<MediaStreamTrack | null> {
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'monitor' }, audio: false });
  const track = stream.getVideoTracks()[0]!;
  if (track.getSettings().displaySurface === 'monitor') return track;
  track.stop();
  return null;
}

/** Scatta foto da una traccia. */
function photographer(track: MediaStreamTrack, maxWidth: number): () => Promise<Blob | null> {
  // Con uno schermo fermo grabFrame può non dare niente, perché non arrivano immagini nuove: allora vale
  // l'ultima mostrata da un video. A scheda nascosta è il contrario: il video si ferma e grabFrame no.
  const video = document.createElement('video');
  video.muted = true;
  video.srcObject = new MediaStream([track]);
  void video.play().catch(() => undefined);
  const encode = (image: ImageBitmap | HTMLVideoElement, width: number, height: number) => {
    if (!width) return null;
    const scale = Math.min(1, maxWidth / width);
    const canvas = new OffscreenCanvas(Math.round(width * scale), Math.round(height * scale));
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.convertToBlob({ type: 'image/webp', quality: 0.5 });
  };
  return async () => {
    if (track.readyState !== 'live') return null;
    try {
      const late = new Promise<never>((_, no) => setTimeout(no, 1500));
      const image = await Promise.race([new window.ImageCapture!(track).grabFrame(), late]);
      return await encode(image, image.width, image.height);
    } catch {
      return encode(video, video.videoWidth, video.videoHeight);
    }
  };
}

export interface Recorder {
  event(kind: EventKind, detail?: string): void;
  /** Manda subito quello che manca: va chiamato prima di consegnare, dopo il server non accetta più niente. */
  flush(): Promise<void>;
  /** Spegne schermo e webcam. */
  stop(): void;
}

interface Callbacks {
  /** Le risposte così come sono adesso, spedite con ogni battito. */
  extra(): Record<string, string>;
  online(ok: boolean): void;
  /** La prova è finita: condivisione fermata, oppure il server l'ha chiusa. */
  ended(by: 'screen' | 'camera' | 'server'): void;
}

export function startRecorder(id: string, tracks: { screen: MediaStreamTrack; camera: MediaStreamTrack }, on: Callbacks): Recorder {
  let events: { kind: EventKind; at: number; detail?: string }[] = [];
  let sending: Promise<void> | null = null;
  let running = true;
  let heardAt = Date.now();
  const shootScreen = photographer(tracks.screen, 1440);
  const shootCamera = photographer(tracks.camera, 320);

  const event: Recorder['event'] = (kind, detail) => void events.push({ kind, at: Date.now(), detail });

  const beat = async () => {
    const [screen, camera] = await Promise.all([shootScreen(), shootCamera()]);
    if (running && !(screen && camera)) event('no_frame', screen ? 'camera' : 'screen');
    const batch = events.slice(0, 50);
    const form = new FormData();
    if (screen) form.append('screen', screen, 'screen.webp');
    if (camera) form.append('camera', camera, 'camera.webp');
    form.append('events', JSON.stringify(batch.map((e) => ({ kind: e.kind, agoMs: Date.now() - e.at, detail: e.detail }))));
    for (const [name, value] of Object.entries(on.extra())) form.append(name, value);
    const res = await fetch(`/api/assessment/beat?id=${id}`, { method: 'POST', body: form, signal: AbortSignal.timeout(10_000) }).catch(() => null);
    // Gli eventi non si perdono: restano in coda finché il server non conferma.
    if (res?.ok) events = events.slice(batch.length);
    if (!running) return;
    if (res?.ok) heardAt = Date.now();
    // Chiusa dal server, o 90 secondi senza che un battito arrivi: finita, anche se la rete non c'è per dirlo.
    if (res?.status === 409 || Date.now() - heardAt > SILENCE_MS) {
      stop();
      on.ended('server');
    } else on.online(res?.ok === true);
  };
  const send = () => (sending ??= beat().finally(() => (sending = null)));

  // Il tempo lo tiene un worker: in una scheda nascosta i timer della pagina rallentano fino a uno al minuto.
  const worker = new Worker(URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${BEAT_MS})`])));
  worker.onmessage = () => void send();
  void send();

  // Fuori = altra scheda o altra finestra. Il browser manda più avvisi per la stessa uscita: ne conta uno.
  let away = !document.hasFocus();
  const onFocusChange = () => {
    const now = document.hidden || !document.hasFocus();
    if (now !== away) event(now ? 'left' : 'back');
    away = now;
  };
  const FOCUS = ['blur', 'focus', 'visibilitychange'];
  for (const name of FOCUS) window.addEventListener(name, onFocusChange, true);
  const monitors = window.screen as Screen & EventTarget & { isExtended?: boolean };
  let extended = false;
  const onMonitors = () => {
    if (monitors.isExtended && !extended) event('two_screens');
    extended = monitors.isExtended === true;
  };
  monitors.addEventListener('change', onMonitors);
  onMonitors();

  const flush = async () => {
    await sending;
    await send();
  };
  const stop = () => {
    running = false;
    worker.terminate();
    for (const name of FOCUS) window.removeEventListener(name, onFocusChange, true);
    monitors.removeEventListener('change', onMonitors);
    tracks.screen.stop();
    tracks.camera.stop();
  };

  for (const track of [tracks.screen, tracks.camera]) {
    track.addEventListener('ended', () => {
      if (!running) return;
      stop();
      on.ended(track === tracks.screen ? 'screen' : 'camera');
    });
  }
  return { event, flush, stop };
}
