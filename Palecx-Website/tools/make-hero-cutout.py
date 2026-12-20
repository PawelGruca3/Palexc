"""Cut the hero figure out of its black backdrop (assets/hero.png).
pip install rembg onnxruntime opencv-python-headless scipy pillow
python3 tools/make-hero-cutout.py source.jpg assets/hero.png
"""
import sys
import numpy as np, cv2
from PIL import Image
from rembg import new_session, remove
from scipy import ndimage as ndi

src = Image.open(sys.argv[1]).convert('RGB')
bright = np.clip((np.array(src) / 255.0) ** 0.35 * 255, 0, 255).astype('uint8')  # lift the dark body so the model sees it
m = np.array(remove(Image.fromarray(bright), session=new_session('u2net'), only_mask=True)).astype(np.float32) / 255
b = ndi.binary_opening(ndi.binary_fill_holes(cv2.GaussianBlur(m, (0, 0), 2) > 0.55), iterations=3)
H, W = b.shape
out, L, R = b.copy(), W, 0
for y in range(585, H):                      # solid shoulders and torso
    xs = np.where(b[y])[0]
    if y >= 700 and len(xs):
        L, R = min(L, xs.min()), max(R, xs.max())
        out[y, L:R + 1] = True
    elif len(xs):
        out[y, xs.min():xs.max() + 1] = True
out = ndi.binary_fill_holes(out)
a = (np.clip((cv2.GaussianBlur(out.astype(np.float32), (0, 0), 3) - 0.5) * 4 + 0.5, 0, 1) * 255).astype('uint8')
Image.fromarray(np.dstack([np.array(src), a]), 'RGBA').save(sys.argv[2], optimize=True)
