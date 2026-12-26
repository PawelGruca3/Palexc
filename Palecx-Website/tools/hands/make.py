#!/usr/bin/env python3
"""Paints the two dotted hands on the front page and writes ../../hands-data.js.   Run: python3 make.py   (needs numpy)

Units: the page is 723 units wide, x from the left edge, y from the top. Every part is a drawn contour that is inflated
into a rounded surface and lit; soft strokes add creases and highlights; the picture is then averaged into dots.
To change a hand, move the contour points."""
import base64, json, os
from concurrent.futures import ProcessPoolExecutor
import numpy as np

K = 4  # paint samples per unit


def curve(pts, sharp=False, n=8):
    p = np.array(pts, float)
    if sharp:
        for q in (.16, .25):
            n = np.roll(p, -1, 0)
            p = np.stack([p + (n - p) * q, n + (p - n) * q], 1).reshape(-1, 2)
        return p
    out, m = [], len(p)
    for i in range(m):
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % m], p[(i + 2) % m]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)


def blur(a, r):
    s = max(r * K, .01)
    k = np.exp(-.5 * (np.arange(-int(3 * s) - 1, int(3 * s) + 2) / s) ** 2)
    k /= k.sum()
    pad = len(k) // 2
    f = lambda v: np.convolve(np.pad(v, pad, mode='edge'), k, 'valid')
    return np.apply_along_axis(f, 1, np.apply_along_axis(f, 0, a))


smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


class Paint:
    def __init__(self, x0, y0, x1, y1):
        self.o = (x0, y0)
        self.X, self.Y = np.meshgrid(np.arange(x0, x1, 1 / K) + .5 / K, np.arange(y0, y1, 1 / K) + .5 / K)
        self.tone = np.zeros_like(self.X)
        self.red = np.zeros_like(self.X)
        self.cover = np.zeros(self.X.shape, bool)

    def region(self, pts, sharp=False):
        p = curve(pts, sharp)
        X, Y, inside, d2 = self.X, self.Y, np.zeros(self.X.shape, bool), np.full(self.X.shape, 1e9)
        for (ax, ay), (bx, by) in zip(p, np.roll(p, -1, 0)):
            ex, ey = bx - ax, by - ay
            t = np.clip(((X - ax) * ex + (Y - ay) * ey) / (ex * ex + ey * ey + 1e-9), 0, 1)
            d2 = np.minimum(d2, (X - ax - ex * t) ** 2 + (Y - ay - ey * t) ** 2)
            c = (ay > Y) != (by > Y)
            inside ^= c & (X < ex * (Y - ay) / (ey if abs(ey) > 1e-9 else 1e-9) + ax)
        return inside, np.sqrt(d2)

    def surface(self, inside, d, r, soft):
        """normal of the contour blown up like a cushion with edge radius r"""
        h = np.where(inside, np.sqrt(np.clip(1 - (1 - np.clip(d / r, 0, 1)) ** 2, 0, 1)) * r, 0)
        h = blur(h, soft)
        gy, gx = np.gradient(h, 1 / K)
        n = np.sqrt(gx * gx + gy * gy + 1)
        return -gx / n, -gy / n, 1 / n

    def shadow(self, inside, amount, r, dx=0, dy=0):
        """a part darkens what lies behind it"""
        s = blur(inside.astype(float), r)
        s = np.roll(s, (int(dy * K), int(dx * K)), (0, 1))
        self.tone *= 1 - amount * np.clip(s, 0, 1)

    def dab(self, pts, w, amount, red=0, within=None):
        """a soft stroke along pts, w wide"""
        d2 = np.full(self.X.shape, 1e9)
        pts = [pts, pts] if np.ndim(pts) == 1 else pts
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            ex, ey = bx - ax, by - ay
            t = np.clip(((self.X - ax) * ex + (self.Y - ay) * ey) / (ex * ex + ey * ey + 1e-9), 0, 1)
            d2 = np.minimum(d2, (self.X - ax - ex * t) ** 2 + (self.Y - ay - ey * t) ** 2)
        g = np.exp(-d2 / (w * w))
        if within is not None:
            g = g * within
        self.tone += amount * g
        self.red += red * g

    def soften(self, r):
        """even out the light inside the shape without letting the black around it creep in"""
        w = blur(self.cover.astype(float), r)
        self.tone = np.where(self.cover, blur(self.tone * self.cover, r) / np.maximum(w, 1e-3), self.tone)

    def dots(self, pitch, phase, colour):
        """averages the picture into dots; along the outline a dot shrinks instead of turning darker"""
        x0, y0 = self.o
        x1, y1 = x0 + self.X.shape[1] / K, y0 + self.X.shape[0] / K
        cx = np.arange(phase[0] + np.ceil((x0 - phase[0]) / pitch) * pitch + pitch / 2, x1 - pitch / 2, pitch)
        cy = np.arange(phase[1] + np.ceil((y0 - phase[1]) / pitch) * pitch + pitch / 2, y1 - pitch / 2, pitch)
        rgb, out = colour(self), []
        for r, y in enumerate(cy):
            for c, x in enumerate(cx):
                j0, j1 = int((y - pitch / 2 - y0) * K), int((y + pitch / 2 - y0) * K)
                i0, i1 = int((x - pitch / 2 - x0) * K), int((x + pitch / 2 - x0) * K)
                m = self.cover[j0:j1, i0:i1]
                if m.mean() < .16:
                    continue
                v = np.clip(np.round(rgb[j0:j1, i0:i1][m].mean(0)), 0, 255).astype(int)
                if v.max() > 6:
                    out.append([c, r, int(round(255 * min(1, m.mean() * 1.15) ** .5)), *v.tolist()])
        return dict(pitch=pitch, x=round(float(cx[0]), 2), y=round(float(cy[0]), 2), dots=out)


def ramp(t, stops):
    t = np.clip(t, 0, 1)
    xs = [s[0] for s in stops]
    return np.stack([np.interp(t, xs, [s[1][i] for s in stops]) for i in range(3)], -1)


# ------------------------------------------------------------------ robot
def robot():
    P = Paint(-32, 176, 270, 372)
    light = lambda n, *l: np.clip(sum(a * b for a, b in zip(n, l)), 0, 1)

    def plate(pts, r, tilt=0, gain=1, base=.0, soft=.5, sharp=True, shade=.55):
        """polished shell: bright strip facing the lamp, dark core, a second reflection on the under side"""
        inside, d = P.region(pts, sharp)
        P.shadow(inside, shade, 1.6)
        nx, ny, nz = P.surface(inside, d, r, soft)
        a = np.radians(tilt)
        up = -(ny * np.cos(a) - nx * np.sin(a))          # +1 faces the lamp, -1 faces away
        t = .30 + .10 * nz
        t = t + .72 * np.exp(-((up - .50) / .27) ** 2)   # lamp
        t = t + .26 * np.exp(-((up + .62) / .20) ** 2)   # floor
        t = t - .10 * np.exp(-((up + .18) / .22) ** 2)   # core shadow
        t = t - .22 * smooth(1.1, 0, d)                  # crisp edge
        P.tone = np.where(inside, np.clip(t * gain + base, 0, 1.2), P.tone)
        P.cover |= inside
        P.d = d
        return inside

    def bevel(inside, w=1.7, dark=.42, lit=.10):
        """a machined edge: falls off to the outside, with a fine bright line just inside"""
        P.tone = np.where(inside, P.tone * (1 - dark * smooth(w, 0, P.d)) + lit * np.exp(-((P.d - w * 1.25) / .75) ** 2) * P.tone * 1.6, P.tone)

    def rod(a, b, w, tone):
        (ax, ay), (bx, by) = a, b
        ex, ey = bx - ax, by - ay
        t = np.clip(((P.X - ax) * ex + (P.Y - ay) * ey) / (ex * ex + ey * ey), 0, 1)
        d = np.hypot(P.X - ax - ex * t, P.Y - ay - ey * t)
        m = d < w
        P.tone = np.where(m, tone * (1 - .5 * (d / w) ** 2), P.tone)
        P.cover |= m

    X, Y = P.X, P.Y
    # joints and tendons, barely lit
    rod((26, 212), (46, 224), 7, .06); rod((22, 238), (44, 240), 10, .055); rod((74, 262), (102, 274), 7, .055)
    rod((86, 290), (98, 292), 6, .10); rod((150, 268), (156, 272), 6, .07); rod((198, 262), (212, 268), 6, .07)
    rod((230, 274), (240, 280), 5, .07); rod((180, 302), (204, 306), 6, .13); rod((104, 330), (116, 338), 6, .07)
    rod((204, 334), (203, 342), 5, .2); rod((184, 334), (172, 340), 5, .08)
    # ring finger, behind
    i = plate([(166, 305), (187, 305), (188, 322), (185, 330), (175, 330), (167, 327)], 7, 80, .62, .03)
    P.dab([(170, 317), (170, 325)], 2.4, .28, within=i); P.dab([(177, 306), (177, 308)], 3, .14, within=i)
    i = plate([(157, 327), (165, 326), (174, 332), (175, 339), (168, 344), (161, 347), (155, 353), (149, 352), (146, 346), (149, 337)], 6, 35, .80, .06)
    P.dab([(159, 329), (157, 338), (155, 346)], 2.6, .25, within=i); P.dab([(169, 337), (161, 342)], 2.2, .22, within=i)
    # upper arm, almost in the dark
    plate([(-32, 176), (4, 180), (20, 185), (33, 190), (36, 203), (28, 207), (16, 208), (14, 216), (-32, 214)], 9, 15, .34, 0)
    P.tone = np.where((X < 40) & (Y < 220), P.tone * smooth(-14, 34, X), P.tone)
    # palm shell under the back plate
    palm = plate([(66, 246), (134, 250), (135, 272), (146, 274), (148, 283), (132, 283), (123, 277), (110, 277), (105, 285), (97, 286), (96, 279),
                  (100, 274), (95, 269), (90, 261), (76, 256)], 9, 5, .62, .02)
    v = np.interp(Y, [250, 254, 258, 263, 267, 270, 273, 276, 280, 286], [.16, .24, .33, .36, .40, .58, .40, .30, .36, .26])
    P.tone = np.where(palm, v * (.80 + .20 * smooth(90, 112, X)) * (1 - .14 * smooth(126, 136, X)), P.tone)
    bevel(palm, 1.2, .35, .05)
    P.dab([(100, 276), (104, 275)], 2, .16, within=palm); P.dab([(134.5, 262), (134.5, 271)], 1, -.12, within=palm)
    # back of the hand: one long polished plate
    back = plate([(43, 202), (68, 201), (84, 206), (99, 211), (113, 216), (126, 221), (138, 226), (150, 231), (161, 237), (162, 245),
                  (150, 247), (142, 250), (137, 255), (92, 255), (64, 249), (36, 247), (26, 242), (27, 232), (35, 224), (35, 211)],
                 21, 14, 1, 0, 1.2)
    glow = np.exp(-(((X - 137) / 19) ** 2 + ((Y - 243 - (X - 137) * .25) / 9) ** 2))
    base = .21 + .53 * smooth(34, 120, X) + .13 * np.exp(-(((X - 58) / 26) ** 2 + ((Y - 208) / 12) ** 2))
    P.tone = np.where(back, base * (.60 + .40 * smooth(256, 238, Y)) * (.92 + .08 * smooth(208, 222, Y - (X - 60) * .3)) + .40 * glow
                      + .045 * np.cos((Y - 214 - (X - 60) * .22) / 2.6) * smooth(50, 90, X), P.tone)   # brushed metal
    bevel(back, 2.6, .30, .07)
    P.dab([(141, 247), (152, 233)], 1.1, -.62, within=back)              # seam before the knuckle
    P.dab([(142.8, 247.6), (153.8, 233.6)], .8, .16, within=back)
    P.dab([(36, 232), (70, 236.5), (112, 243)], .8, -.10, within=back)   # fine panel line
    P.dab([(36, 233.6), (70, 238.1), (112, 244.6)], .7, .05, within=back)
    # ball of the thumb
    ball = plate([(43, 251), (63, 250), (71, 256), (77, 263), (82, 269), (85, 275), (85, 281), (73, 282), (71, 288), (66, 292), (61, 298),
                  (54, 299), (48, 293), (43, 286), (38, 278), (35, 270), (35, 257)], 15, 15, .55, .0, 1.2)
    P.tone = np.where(ball, .17 + .30 * smooth(38, 76, X + (Y - 270) * .12) + .16 * np.exp(-(((X - 71) / 8) ** 2 + ((Y - 272) / 11) ** 2))
                      + .12 * np.exp(-((Y - 253) / 5) ** 2), P.tone)
    bevel(ball, 2.6, .40, .10)
    P.dab([(76, 280), (83, 280)], 2.4, .30, within=ball)
    # thumb
    th = plate([(77, 290), (94, 290), (96, 297), (101, 303), (104, 309), (104, 318), (99, 326), (93, 332), (88, 333), (82, 327), (77, 319),
           (70, 312), (70, 300), (74, 295)], 9, 58, .92, .0, .8)
    u = X - np.interp(Y, [290, 300, 312, 324, 334], [86, 92, 99, 103, 98])
    P.tone = np.where(th, .30 + .50 * np.exp(-(u / 5.2) ** 2) + .16 * np.exp(-((u + 9) / 7) ** 2) * smooth(312, 296, Y) - .10 * smooth(320, 334, Y), P.tone)
    P.dab([(80, 292), (92, 292)], 2, .30, within=th); P.dab([(98, 313), (102, 319)], 2.6, .25, within=th); bevel(th, 2.0, .40, .06)
    plate([(113, 321), (118, 322), (124, 328), (130, 335), (133, 343), (131, 355), (120, 355), (111, 351), (104, 344), (103, 340), (108, 333)],
          8, 52, .88, .02, .8)
    # index finger: three machined segments
    first = plate([(148, 247), (194, 247), (195, 252), (193, 272), (153, 273), (149, 266), (145, 260)], 8, 0, 1, .03)
    bands = np.interp(Y, [247, 249.5, 253, 257, 262, 266.5, 271, 273], [.80, .88, 1.10, .58, .32, .56, .34, .22])
    P.tone = np.where(first, bands - .10 * smooth(150, 146, X) - .08 * smooth(190, 194, X), P.tone)
    bevel(first, 1.0, .30, .04)
    # middle finger, first segment sits under the index finger
    m1 = plate([(163, 273), (192, 273), (196, 279), (198, 288), (193, 294), (164, 295), (161, 287), (153, 282), (153, 277)], 10, 25, .52, .07)
    P.dab([(160, 280), (182, 288)], 3.5, .06, within=m1)
    P.dab([(184, 275), (190, 279), (195, 286)], 3.6, .55, within=m1); P.dab([(166, 292), (190, 292)], 1.8, .12, within=m1)
    m2 = plate([(192, 297), (205, 297), (206, 315), (210, 319), (210, 330), (188, 330), (187, 314), (190, 304)], 8, 90, .50, .14)
    P.tone = np.where(m2, .27 + .27 * np.exp(-((X - 195.5) / 5.5) ** 2) + .13 * np.exp(-((X - 206) / 2.6) ** 2) - .06 * smooth(318, 330, Y), P.tone)
    bevel(m2, 1.5, .40, .05)
    m3 = plate([(188, 334), (205, 334), (206, 348), (202, 356), (199, 365), (189, 365), (184, 358), (184, 347), (187, 342)], 8, 80, .48, .13)
    P.tone = np.where(m3, .22 + .30 * np.exp(-((X - 190.5 - (345 - Y) * .12) / 5) ** 2) + .10 * np.exp(-((X - 202.5) / 2.4) ** 2) + .10 * np.exp(-((Y - 362) / 2.2) ** 2), P.tone)
    bevel(m3, 1.6, .40, .05)
    i2 = plate([(205, 251), (213, 251), (222, 257), (232, 261), (232, 268), (225, 272), (224, 277), (212, 278), (208, 272), (202, 269), (202, 260)],
          7, 32, 1.04, .02)
    P.dab([(207, 253), (218, 259), (230, 263)], 2.7, .75, within=i2)
    i3 = plate([(234, 264), (240, 266), (249, 271), (257, 275), (263, 280), (262, 285), (255, 290), (246, 290), (239, 286), (229, 283), (228, 277), (233, 273)],
          7, 30, 1.04, .02)
    P.dab([(234, 266.5), (246, 272.5), (256, 279)], 2.7, .70, within=i3)
    cut = np.abs((X - 230.5) * .80 + (Y - 271) * -.45) < 1.0
    P.tone = np.where(cut & (Y > 258) & (Y < 284) & (X > 220), .04, P.tone)
    cut = np.abs((X - 105.5) * .62 + (Y - 327) * .78) < 2.2
    P.tone = np.where(cut & (X > 92) & (X < 118) & (Y > 316) & (Y < 340), .10, P.tone)
    P.soften(.55)
    # screw heads catching the light
    for x, y, v in [(84.5, 257.5, .7), (194.5, 249, .9), (203.5, 297.5, 1), (106.5, 315, .75), (110.5, 319.5, .4), (58, 301.5, .35), (91, 279, .34)]:
        rod((x - .1, y), (x + .1, y), 2.7, v)
    metal = [(0, (0, 0, 0)), (.1, (22, 22, 22)), (.3, (74, 74, 74)), (.55, (146, 146, 146)), (.8, (214, 214, 214)), (1, (255, 255, 255))]
    return P.dots(3.1, (-1.4, .1), lambda p: ramp(p.tone, metal))


# ------------------------------------------------------------------ human
def human():
    P = Paint(468, 306, 768, 530)
    X, Y = P.X, P.Y

    def flesh(pts, r, lo, hi, soft=1.2, lamp=(-.34, -.80, .50), red=0., shade=.35, sr=2.5):
        inside, d = P.region(pts)
        P.shadow(inside, shade, sr, 0, 1.5)
        n = P.surface(inside, d, r, soft)
        f = np.clip(sum(a * b for a, b in zip(n, lamp)) * .62 + .38, 0, 1)
        P.tone = np.where(inside, lo + (hi - lo) * f, P.tone)
        P.red = np.where(inside, red + .25 * smooth(.62, .30, f), P.red)
        P.cover |= inside
        return inside

    # the hollow of the hand, in warm shadow
    hollow = flesh([(520, 370), (534, 352), (552, 352), (580, 362), (594, 384), (592, 408), (560, 414), (524, 412), (510, 400)], 26, .37, .47, 2, red=.34, shade=.0)
    P.dab([(528, 372), (546, 373)], 6, -.13, -.1); P.dab([(540, 384), (556, 384)], 4, -.08, -.1); P.dab([(560, 386), (568, 380)], 5, -.05, .4)
    P.dab([(543, 388), (580, 395)], 5, .03, -.35)
    # little finger behind the thumb
    little = flesh([(538, 402), (546, 397), (566, 396), (588, 397), (590, 405), (560, 408), (538, 409)], 5, .38, .80, .8, red=.55)
    # ring finger
    ring = flesh([(538, 380), (528, 384), (520, 391), (508, 396), (500, 402), (499, 410), (510, 412), (527, 412), (538, 402), (548, 392), (550, 383)],
                 9, .38, .56, 1, red=.70, shade=.15)
    P.dab([(505, 399), (517, 394), (527, 387), (535, 383)], 2.0, .30, -.2, ring)
    P.dab([(512, 408), (526, 408)], 2.4, .14, -.1, ring)
    # middle finger, bent, lit along its back
    mid = flesh([(547, 353), (538, 350), (528, 351), (519, 356), (511, 363), (503, 369), (497, 375), (491, 382), (485, 389), (482, 396), (475, 401),
                 (473, 409), (476, 415), (485, 420), (497, 421), (504, 414), (506, 405), (513, 396), (522, 386), (533, 375), (546, 367), (549, 360)],
                15, .42, .84, 1.2, red=.45, shade=.2)
    P.dab([(478, 401), (486, 389), (497, 375), (511, 363), (527, 353), (543, 352)], 2.7, .26, -.45, mid)
    P.dab([(483, 411), (492, 409), (500, 398), (514, 384), (530, 371)], 5.5, -.05, .15, mid)
    P.dab([(478, 411), (490, 416)], 7, -.03, .55, mid)
    # index finger, back of the hand, wrist and forearm in one contour
    body = flesh([(473, 323), (476, 318), (488, 316.5), (503, 317.5), (522, 320.5), (541, 321), (552, 326), (567, 332.5), (580, 340), (592, 347),
                  (611, 351), (626, 361), (642, 371), (663, 384), (678, 393), (690, 399), (705, 408), (722, 419), (770, 450), (775, 535), (715, 497),
                  (690, 485), (668, 476), (648, 466), (629, 461), (613, 454), (601, 444), (586, 440), (565, 437), (548, 434), (560, 424), (584, 410),
                  (587, 396), (584, 378), (574, 367), (560, 361), (547, 354), (540, 347), (521, 346), (505, 341), (488, 336.5), (479, 332)],
                 19, .42, .80, 2.5, red=.10, shade=.0)
    fing = smooth(556, 530, X) * body
    # finger: pale ridge on top, rosy flank, brown under side
    top = np.interp(X, [473, 503, 541, 556], [316.5, 317, 320.5, 327]); low = np.interp(X, [473, 488, 505, 521, 540, 556], [329, 336.5, 341, 346, 348, 362])
    v = np.clip((Y - top) / (low - top), 0, 1)
    P.tone = np.where(fing > 0, P.tone * (1 - fing) + fing * np.interp(v, [0, .22, .45, .7, 1], [1.0, .93, .80, .60, .46]), P.tone)
    P.red += fing * (np.interp(v, [0, .3, .6, 1], [-.2, .0, .25, .30]) + .70 * smooth(508, 478, X) * smooth(.12, .5, v))
    # back of the hand and palm heel
    P.dab([(560, 335), (592, 353), (614, 360)], 8, .10, -.1, body)
    P.dab([(546, 351), (560, 358), (574, 366), (582, 378), (584, 392)], 6.5, -.21, .22, body); P.dab([(560, 350), (576, 360)], 5, -.05, .3, body)
    P.dab([(590, 390), (602, 386)], 4.5, -.13, .45, body); P.dab([(590, 398), (610, 396)], 4, .0, .30, body)
    P.dab([(590, 405), (612, 408), (630, 410)], 10, .27, -.25, body)
    P.dab([(610, 372), (640, 392)], 14, .02, -.1, body)
    # thumb and the soft edge below it
    thumb = flesh([(522, 415), (526, 407), (534, 402.5), (548, 401), (566, 402.5), (586, 405), (606, 409), (618, 424), (606, 440), (586, 439.5), (565, 436),
                   (548, 435), (536, 431), (527, 425)], 13, .44, .84, 1.4, red=.22, shade=.25)
    P.dab([(531, 408), (546, 405), (566, 405)], 3.2, .30, -.3, thumb)
    P.dab([(566, 409), (590, 411), (608, 412)], 4.5, .28, -.3, thumb)
    P.dab([(525, 420), (540, 421)], 4, .0, .55, thumb); P.dab([(543, 412), (545, 422)], 2.5, -.04, .5, thumb)
    P.dab([(566, 404), (582, 403.5)], 2.4, -.36, .5)
    # small folds and tendons
    for a, b, w, v in [((506, 319), (508, 327), .9, -.09), ((509, 319), (511, 326), .8, -.06), ((538, 323), (541, 332), 1.1, -.08), ((542, 323), (545, 331), .9, -.05),
                       ((588, 366), (614, 384), 2.4, .05), ((592, 374), (616, 392), 2.0, -.05), ((560, 341), (586, 356), 2.6, .05), ((640, 384), (676, 404), 3.0, .04),
                       ((556, 406), (558, 413), .8, -.08), ((560, 406), (562, 412), .7, -.05)]:
        P.dab([a, b], w, v, .02, within=body | thumb)
    P.dab([(478, 319.5), (489, 319)], 2.0, .12, -.35, within=body)      # nail
    P.dab([(589, 372), (590, 400)], 4.5, -.10, .15, within=body)        # the palm rolls into the hollow
    # the lamp only reaches the near side of the arm: shadow band underneath, light dying to the right
    edge = np.interp(X, [530, 552, 590, 630, 680, 740], [430, 419, 420.5, 423, 430, 440])
    wide = np.interp(X, [552, 600, 660, 740], [1, 1.5, 3.4, 4.5])
    under = smooth(edge - 4 * wide, edge + 6 * wide, Y) * smooth(528, 556, X) * P.cover
    bottom = np.interp(X, [540, 586, 601, 629, 668, 715], [434, 440, 444, 461, 476, 497])
    shade = .37 - .06 * smooth(585, 620, X) + .13 * np.exp(-((Y - bottom) / 6) ** 2)
    P.tone = P.tone * (1 - under) + under * np.minimum(shade, P.tone)
    P.red = P.red * (1 - under) + under * (.10 + .30 * np.exp(-((Y - bottom) / 6) ** 2))
    P.tone *= 1 - .95 * np.clip((X + (Y - 400) * .06 - 604) / 134, 0, 1) ** 1.05
    P.red *= 1 - .8 * smooth(590, 650, X)
    grey = smooth(600, 670, X)
    P.tone = np.where(P.cover, P.tone, P.tone)
    P.soften(1.0)
    rng = np.random.default_rng(4)  # skin is never even
    grain = blur(rng.normal(size=X.shape), .9); grain /= grain.std()
    mott = blur(rng.normal(size=X.shape), 4.5); mott /= mott.std()
    P.tone *= 1 + .022 * grain + .028 * mott
    P.red += (.02 * grain + .06 * mott) * smooth(680, 620, X)
    skin = [(0, (0, 0, 0)), (.12, (31, 20, 16)), (.28, (84, 52, 43)), (.42, (128, 84, 69)), (.58, (178, 128, 107)), (.74, (217, 172, 148)),
            (.88, (244, 215, 194)), (1, (255, 246, 236))]

    def colour(p):
        c = ramp(p.tone, skin)
        c = c * (1 - .45 * grey[..., None]) + c.mean(-1, keepdims=True) * np.array([1.06, 1, .93]) * .45 * grey[..., None]
        r = np.clip(p.red, 0, 1)[..., None]
        return c * (1 - r) + c * np.array([1.03, .70, .74]) * r
    return P.dots(3.1, (-1, 1.8), colour)


def paint(name):
    return dict(robot=robot, human=human)[name]()


if __name__ == '__main__':
    with ProcessPoolExecutor(2) as pool:
        hands = dict(zip(('robot', 'human'), pool.map(paint, ('robot', 'human'))))
    for k, h in hands.items():
        print(k, len(h['dots']), 'dots')
        h['dots'] = base64.b64encode(bytes(v for d in h['dots'] for v in d)).decode()
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../hands-data.js')
    open(out, 'w').write('/* Dot data for the two hands on the front page, made by tools/hands/make.py. */\nwindow.PALECX_HANDS = '
                         + json.dumps(hands, separators=(',', ':')) + ';\n')
