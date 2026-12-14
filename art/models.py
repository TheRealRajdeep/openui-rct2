"""The park objects, as 3D models."""
import functools
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt, map_coordinates
from render import *

@functools.lru_cache(None)
def glyphs(text, font, px, gap=0):
    """Signed distance field of a word, 8 samples per unit. px = cap height in units."""
    k = 8; f = ImageFont.truetype(font, 400); b = f.getbbox("U"); f = ImageFont.truetype(font, int(400 * px * k / (b[3] - b[1]))); b = f.getbbox("U"); x = 24; pos = []
    for ch in text: pos.append(x); x += f.getlength(ch) + gap * k
    im = Image.new("L", (int(x) + 24, int((px + 12) * k)), 0); dr = ImageDraw.Draw(im)
    for ch, q in zip(text, pos): dr.text((q, 6 * k - b[1]), ch, font=f, fill=255)
    a = np.asarray(im) > 127; return (distance_transform_edt(~a) - distance_transform_edt(a)) / k, im.width / k, px
def word(p, text, font, px, cu, base, gap=0):
    sd, w, h = glyphs(text, font, px, gap); return map_coordinates(sd, [(6 + h - (p[2] - base)) * 8, (p[0] - cu + w / 2) * 8], order=1, mode="nearest")

def bubble2(x, y, cx, cy, hx, hy, r=2.5, tail=4.0):
    """Speech bubble outline with a tail at the bottom left: the project's mark."""
    b = rbox2(x, y, cx, cy, hx, hy, r); tx, ty = x - (cx - hx * 0.35), y - (cy - hy)
    return np.minimum(b, np.maximum(np.maximum(tx - 2.4, ty - 1), (-tx * 1.0 - ty - tail - .5) * 0.7 + np.maximum(0, -tx - 2) * 0 + np.maximum(-tail - ty, 0)))
def stripes(a, n, m1, m2): return np.where(np.floor(a * n) % 2 == 0, m1, m2)

def ask_kiosk(p):
    """Round information booth with a big speech-bubble question mark on the roof."""
    u, v, w = p; s = Scene(p); r = np.hypot(u, v); ang = np.arctan2(v, u) / (2 * np.pi)
    s.add(cyl(p, (0, 0, .8), 14.5, .8), GREY, .05)
    s.add(cyl(p, (0, 0, 6), 12.2, 5), np.where(np.abs(w - 9.6) < .9, YELLOW, TEAL), 0)
    s.add(cyl(p, (0, 0, 11.6), 13.2, .8), BROWN, .12)
    s.add(cyl(p, (0, 0, 16), 8.5, 6), NAVY, -.25)
    for i in range(6): a = 2 * np.pi * (i + .5) / 6; s.add(cyl(p, (12 * np.cos(a), 12 * np.sin(a), 16), .8, 6), GREY, .15)
    s.add(sphere(p, (4, 8.5, 14.2), 1.9), TAN, .1); s.add(cyl(p, (4, 8.5, 12.4), 1.9, 1.6), ORANGE, 0); s.add(box(p, (-4, 11, 12.8), (2, 1.2, .5)), YELLOW, .2)
    s.add(cone(p, (0, 0, 21.5), 15.8, 3.2, 8), stripes(ang + 1 / 24, 12, TEAL, GREY), np.where(stripes(ang + 1 / 24, 12, 0, 1) == 1, .16, .04))
    s.add(cyl(p, (0, 0, 21.3), 15.8, .7), YELLOW, .08); s.add(cyl(p, (0, 0, 31), 1.5, 3), GREY, .1)
    b = bubble2(u, w, 0, 43.5, 11.5, 9, 3.2, 4); q = word((np.where(v < 0, -u, u), v, w), "?", "ariblk.ttf", 13.5, 0, 37)  # reads correctly from behind too
    face = np.where(b > -1.5, YELLOW, np.where(q < .25, NAVY, GREY)); lift = np.where(b > -1.5, .1, np.where(q < .25, -.2, .34))
    s.add(extrude(b, p, 0, 2.4), np.where(np.abs(v) > 2.2, face, YELLOW), np.where(np.abs(v) > 2.2, lift, 0)); return s

def token_donuts(p):
    """Square stall, striped awning over the counter, iced doughnut on the roof."""
    u, v, w = p; s = Scene(p)
    s.add(box(p, (0, 0, .6), (13.4, 13.4, .6)), GREY, .05)
    s.add(box(p, (0, -1.5, 12), (11.8, 11.2, 11.5)), np.where(w < 7.5, TEAL, BROWN), np.where(w < 7.5, 0, .14))
    s.cut(box(p, (0, 7, 14.8), (10.2, 7, 6.6)), BROWN, -.1)
    s.add(box(p, (0, 9.6, 8), (11.8, 2.6, .7)), GREY, .22)
    for i, m in enumerate((PINK, BROWN, YELLOW, PINK)): s.add(torus(p, (-7.2 + i * 4.8, 10, 10.9), 1.4, .9), m, .12)
    a = (w - 22.6) + (v - 9) * .75; s.add(np.maximum(np.maximum(np.abs(a) - .7, np.abs(u) - 12.6), np.maximum(v - 13.4, 8 - v)) * .75, stripes((u + 12.6) / 25.2, 7, PINK, GREY), np.where(stripes((u + 12.6) / 25.2, 7, 0, 1) == 1, .28, .02))
    s.add(box(p, (0, -1.5, 24), (12.8, 12, 1), .4), TEAL, .06); s.add(box(p, (0, -1.5, 25.2), (10.8, 10, .5)), GREY, 0)
    for x in (-4.5, 4.5): s.add(cyl(p, (x, -1, 26), .9, 2.5), GREY, .1)
    c = (0, -1, 38); ring = np.hypot(u, w - 38); t = torus(p, c, 8, 4.3); th = np.arctan2(w - 38, u); drip = .55 * np.sin(th * 7) + .35 * np.sin(th * 3 + 1)
    s.add(t, ORANGE, .02); ice = np.maximum(t - .55, np.maximum(-(np.abs(v + 1) - 1.0), np.abs(ring - 8) - 3.5 - drip * .8)); sp = np.zeros(u.shape, int); rng = np.random.RandomState(4)
    for i in range(22): h = 2 * np.pi * i / 22 + rng.rand() * .2; rr = 6.1 + 3.9 * rng.rand(); k = np.hypot(u - rr * np.cos(h), w - 38 - rr * np.sin(h)) < .78; sp = np.where(k, (YELLOW, TEAL, GREY)[i % 3], sp)
    s.add(ice, np.where(sp > 0, sp, PINK), np.where(sp > 0, .3, .12)); return s

def cache_flush(p):
    """Toilet block. The front doorway is tagged with the NAVY ramp at its darkest so build.py can split it into its own layer."""
    u, v, w = p; s = Scene(p)
    s.add(box(p, (0, 0, .5), (15.5, 15.5, .5)), GREY, 0)
    tile = (np.floor(u / 4) + np.floor(v / 4) + np.floor(w / 4)) % 2 == 0
    s.add(box(p, (0, -1, 10), (14, 13.5, 10)), np.where(w < 9, TEAL, GREY), np.where(w < 9, np.where(tile, .1, -.02), .16))
    for y in (-8, 2): s.add(box(p, (0, y, 14), (14.2, 3, 1.8)), NAVY, -.05)
    s.add(box(p, (0, -14.4, 14), (6, .4, 1.8)), NAVY, -.05)
    s.cut(box(p, (0, 13, 7), (3.6, 5, 7)), DOOR, 0)
    for x, dress in ((-9, 0), (9, 1)):  # the two signs beside the door
        s.add(box(p, (x, 12.7, 9.5), (3.1, .5, 5.2)), YELLOW, .1); bodyw = np.where(w < 8.6, 1.9 if dress else 1.1, 1.5 if not dress else 1.0)
        man = np.minimum(np.hypot(u - x, w - 13) - 1.15, np.maximum(np.abs(u - x) - bodyw, np.abs(w - 8.6) - 3.1)); s.add(np.maximum(man, np.abs(v - 13.2) - .3) * .7, NAVY, -.1)
    s.add(wedge(p, (0, 0, 19.6), 16, 15.6, 8.5), np.where(np.abs(v) > 14.6, GREY, np.where(np.floor((w - 19.6) / 1.7) % 2 == 0, TEAL, TEAL)), np.where(np.abs(v) > 14.6, .2, np.where(np.floor((w - 19.6) / 1.7) % 2 == 0, .05, -.07)))
    # circular refresh arrow on the gable: the cache gets flushed
    a = np.arctan2(w - 23, u); r = np.hypot(u, w - 23); arc = np.maximum(np.abs(r - 2.5) - .75, np.where((a > .2) & (a < 1.1), 1, -1)); head = np.maximum(np.abs(u - 2.4) + np.abs(w - 24.1) - 1.6, -9)
    s.add(np.maximum(np.minimum(arc, head), np.abs(v - 15.7) - .35) * .6, BLUE, -.05); return s
DOOR = 1000  # not a real ramp; build.py replaces it

def park_sign(p, text="OpenUI"):
    """Hollywood-style letters on a planter, five tiles wide, with the speech-bubble mark at the left end."""
    u, v, w = p; s = Scene(p)
    s.add(box(p, (0, 0, 2.2), (78, 7, 2.2), .5), BROWN, .02); s.add(box(p, (0, 0, 4.5), (76.6, 5.8, .6)), GREEN, -.1)
    bush = 1e9
    for i in range(26): x = -74 + i * 5.92; s.add(sphere(p, (x, 4.4 + (i % 3) * .4, 5.4), 1.7 + (i % 2) * .4), (GREEN, GREEN, PINK, GREEN, YELLOW)[i % 5], (.0, .08, .2, .05, .15)[i % 5])
    for x in range(-18, 76, 12): s.add(box(p, (x, -3.4, 12), (.6, .6, 10)), GREY, -.1)
    g = word(p, text, "ariblk.ttf", 21, 26, 11, .4)
    s.add(extrude(g, p, 0, 3), np.where(v > 2.85, GREY, TEAL), np.where(v > 2.85, .34, .0))
    b = bubble2(u, w, -54, 24, 17, 13.5, 4, 5); s.add(extrude(b, p, 0, 3), np.where(v > 2.85, np.where(b > -1.7, YELLOW, NAVY), TEAL), np.where(v > 2.85, np.where(b > -1.7, .1, -.12), 0))
    lp, cars = loop_mark(u, w, -54, 23.5, 1.25); s.add(np.maximum(lp, np.abs(v - 3) - .8), YELLOW, .25); s.add(np.maximum(cars, np.abs(v - 3) - 1.6), ORANGE, .1); return s

def loop_mark(x, y, cx, cy, k):
    """A coaster loop with a train on it, as a 2D distance."""
    x, y = (x - cx) / k, (y - cy) / k; ring = np.abs(np.hypot(x, y - .6) - 6) - .95
    base = np.maximum(np.abs(y + 5.6) - .95, np.abs(x) - 11.5); cars = 1e9
    for a in (2.35, 1.75, 1.15): cars = np.minimum(cars, np.hypot(x - 6 * np.cos(a), y - .6 - 6 * np.sin(a)) - 1.75)
    return np.minimum(ring, base) * k, cars * k

@functools.lru_cache(None)
def fire_field(w, h, seed, n):
    """Signed distances of three flame layers (red, orange, yellow) rising from a base line; 4 samples per unit, origin at bottom middle."""
    import burn
    rng = np.random.RandomState(seed); k = 4; step = w / n
    roots = [((i + .5) * step * k + 8 * k, (h + 2) * k, rng.uniform(.45, .95) * h * k * (1 if i % 3 else 1.1), step * .95 * k, rng.rand()) for i in range(n)]
    layers = burn.flames((int((h + 6) * k), int((w + 16) * k)), roots, 0.0)[:3]; return [(distance_transform_edt(~m) - distance_transform_edt(m)) / k for m in layers], w, h
def fire(s, p, base, w, h, seed, n, depth, cu=0):
    f, w, h = fire_field(w, h, seed, n)
    for sd, (mat, lift, d) in zip(f, ((RED0, GLOW + .46, depth), (ORANGE, GLOW + .56, depth + .7), (YELLOW, GLOW + .72, depth + 1.4))):
        q = map_coordinates(sd, [(h + 2 - (p[2] - base)) * 4, (p[0] - cu + w / 2 + 8) * 4], order=1, mode="nearest"); s.add(np.maximum(extrude(q, p, 0, d), base - 3 - p[2]), mat, lift)
RED0 = 166

def burn_sign(p):
    """BurnTheChat billboard: a giant chat bubble on fire, four tiles wide, readable from both sides."""
    u, v, w = p; s = Scene(p); ru = np.where(v < 0, -u, u)
    s.add(box(p, (0, 0, 1.8), (62, 8, 1.8), .5), GREY, -.1); s.add(box(p, (0, 0, 3.7), (60.6, 6.8, .5)), RED, -.1)
    for i in range(16): x = -56 + i * 7.5; s.add(sphere(p, (x, 5 * (-1) ** i, 4.4), 2.1 + (i % 3) * .3), (GREY, RED0, ORANGE)[i % 3], (-.3, .0, .1)[i % 3])   # coals
    for x in (-30, 34): s.add(cyl(p, (x, 0, 9), 1.7, 7), GREY, -.12)
    b = bubble2(u, w, 0, 36, 58, 22, 7, 7.5); s.add(extrude(b, p, 0, 3.2), TEAL, -.02)
    t1 = word((ru, v, w), "BurnThe", "ariblk.ttf", 16.5, 0, 37.6, .5); t2 = word((ru, v, w), "Chat", "ariblk.ttf", 16.5, 0, 17.6, .5); t = np.minimum(t1, t2); hot = w < 36
    s.add(np.maximum(b + 2.4, np.abs(v) - 3.7), np.where(t < 1.6, NAVY, TEAL), np.where(t < 1.6, -.25, -.02 - (36 - w) * -.004))
    band = np.where(hot, np.where(w > 28.5, ORANGE, YELLOW), GREY); s.add(extrude(t, p, 0, 5), band, np.where(hot, np.where(w > 28.5, .08, .2), .34))
    fire(s, p, 55.5, 108, 30, 5, 10, 1.1); return s
