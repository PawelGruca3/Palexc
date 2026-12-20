"""Generates assets/hero.png: a rim-lit silhouette cutout used until a real photo is dropped in.
Replace assets/hero.png with any transparent PNG (about 1000x1400, subject anchored bottom)."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S = 2
PAD = 200                                  # extra rows below the crop so edges do not glow at the bottom
W, H = 1000 * S, (1400 + PAD) * S
m = Image.new("L", (W, H), 0)
d = ImageDraw.Draw(m)
def e(cx, cy, rx, ry): d.ellipse([(cx-rx)*S, (cy-ry)*S, (cx+rx)*S, (cy+ry)*S], fill=255)
def poly(pts): d.polygon([(x*S, y*S) for x, y in pts], fill=255)

e(515, 365, 138, 178)                     # head
e(505, 262, 142, 112)                     # hair
poly([(430, 480), (600, 480), (640, 690), (400, 690)])                       # neck, widening to the trapezius
poly([(60, 1700), (95, 1000), (210, 830), (400, 705), (640, 705), (820, 830), (930, 1000), (950, 1700)])
e(215, 960, 135, 130); e(800, 960, 135, 130)                                 # shoulder caps
m = m.filter(ImageFilter.GaussianBlur(16 * S))
m = m.point(lambda v: 0 if v < 110 else (255 if v > 146 else int((v - 110) * 255 / 36)))
m = m.filter(ImageFilter.GaussianBlur(1.0 * S))

a = np.asarray(m).astype(np.float32) / 255.0
def shifted(arr, dx, dy=0):
    out = np.zeros_like(arr)
    if dx > 0: out[:, :-dx] = arr[:, dx:]
    if dy > 0: out[:-dy, :] = arr[dy:, :]
    return out
def blur(arr, r): return np.asarray(Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255.0

thin = blur(np.clip(a - shifted(a, 7 * S), 0, 1), 1.2 * S)               # crisp edge light, right
soft = blur(np.clip(a - shifted(a, 46 * S), 0, 1), 26 * S) * a           # falloff into the body
top = blur(np.clip(a - shifted(a, 0, 10 * S), 0, 1), 3 * S)              # faint light on the crown
yy = np.linspace(0, 1, H, dtype=np.float32)[:, None]
body = 0.050 + 0.018 * (1 - yy)
col = np.repeat((body * np.array([0.98, 1.0, 1.06], np.float32))[:, None, :] if False else (body[..., None] * np.array([0.98, 1.0, 1.06], np.float32)), W, axis=1)
ice = np.array([0.88, 0.92, 0.96], np.float32)
light = np.clip(thin * 0.95 + soft * 0.55 + top * 0.25, 0, 1)[..., None]
col = col * (1 - light) + ice * light
rng = np.random.default_rng(7)
col = col + rng.normal(0, 0.010, (H, W, 1)).astype(np.float32)           # grain
rgba = np.dstack([np.clip(col, 0, 1), a])
img = Image.fromarray((rgba * 255).astype(np.uint8), "RGBA").crop((0, 0, W, 1400 * S)).resize((1000, 1400), Image.LANCZOS)
img.save("assets/hero.png", optimize=True)
print(img.size)
