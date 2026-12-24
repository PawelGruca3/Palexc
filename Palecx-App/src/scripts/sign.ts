// Il segno di ogni agente: una curva chiusa fatta da due cerchi che girano uno sull'altro.
// Gira tutta intera, quindi resta riconoscibile: ognuno ha la sua, come un'iniziale.
export const BLUE = '59,158,250';
export const WHITE = '255,255,255';
export type Point = { x: number; y: number };

/** Velocità del primo cerchio, del secondo, e quanto pesa il secondo. Nell'ordine di FIELDS. */
const SIGNS: [number, number, number][] = [
  [1, -2, 1], [1, -3, 1], [1, -3, 0.6], [1, -4, 1], [1, 2, 0.5], [1, -2, 0.5], [1, -5, 0.2], [2, -3, 0.65], [1, 9, 0.28],
  [1, 4, 0.6], [1, -2, 1.9], [1, -5, 1], [1, 3, 0.75], [3, -4, 0.8], [1, 5, 0.42], [1, -3, 0.12], [1, 2, 1.5],
];

export function drawRing(g: CanvasRenderingContext2D, p: Point, r: number, colour: string, width = 1.25, from = 0, to = Math.PI * 2): void {
  g.beginPath();
  g.arc(p.x, p.y, r, from, to);
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.stroke();
}

/** `lit` da 0 (riposo) a 1 (sta leggendo), `turn` in radianti, `peek` da 0 a 1 quando Argus lo guarda. */
export function drawSign(g: CanvasRenderingContext2D, p: Point, i: number, o: { r: number; lit: number; turn: number; peek?: number }): void {
  const [a, b, d] = SIGNS[i % SIGNS.length]!;
  const r = o.r / (1 + d);
  g.beginPath();
  for (let k = 0; k <= 160; k++) {
    const q = (k / 160) * Math.PI * 2;
    const x = Math.cos(a * q) + d * Math.cos(b * q);
    const y = Math.sin(a * q) + d * Math.sin(b * q);
    g.lineTo(p.x + (x * Math.cos(o.turn) - y * Math.sin(o.turn)) * r, p.y + (x * Math.sin(o.turn) + y * Math.cos(o.turn)) * r);
  }
  g.strokeStyle = `rgba(${WHITE},${Math.min(1, 0.55 + o.lit * 0.45 + (o.peek ?? 0) * 0.4)})`;
  g.lineWidth = 1.25 + o.lit * 0.6;
  g.stroke();
}
