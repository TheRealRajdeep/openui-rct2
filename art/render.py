"""Renders small 3D models to RCT2 sprites, straight into the game's own 256-colour palette.

Model space (game units, one tile = 32): u = right, v = towards the viewer (front), w = up. The tile spans -16..16 in u and v.
Projection matches the game exactly: screen x = y - x, screen y = (x + y) / 2 - z, and sprite offset 0,0 = top corner of the tile diamond."""
import json, os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PALETTE = [tuple(c) for c in json.load(open(os.path.join(HERE, "palette.json")))]
# First palette index of each 12-step dark-to-light ramp. 202 (pink) and 243+ (red) get recoloured by the game on some objects.
GREY, OLIVE, SAND, YELLOW, RED, GREEN, TAN, NAVY, BLUE, PURPLE, ORANGE, TEAL, PINK, BROWN = 10, 22, 34, 46, 58, 94, 106, 118, 130, 154, 178, 190, 202, 214
GLOW = 10
BAYER = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + 0.5) / 16 - 0.5
LIGHT = np.array([0.60, 0.20, 0.78]); LIGHT = LIGHT / np.linalg.norm(LIGHT)  # world frame: left faces bright, right faces dark, like native art

# ---- shapes: each takes (u, v, w) arrays and returns signed distance
def box(p, c, h, r=0.0):
    q = [np.abs(p[i] - c[i]) - h[i] + r for i in range(3)]
    return np.sqrt(sum(np.maximum(a, 0) ** 2 for a in q)) + np.minimum(np.maximum(q[0], np.maximum(q[1], q[2])), 0) - r
def cyl(p, c, rad, h):
    a, b = np.hypot(p[0] - c[0], p[1] - c[1]) - rad, np.abs(p[2] - c[2]) - h
    return np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0))
def cone(p, c, r0, r1, h):  # r0 at the bottom, r1 at the top, full height h; slightly conservative
    t = np.clip((p[2] - c[2]) / h, 0, 1); a = (np.hypot(p[0] - c[0], p[1] - c[1]) - (r0 + (r1 - r0) * t)) * (h / np.hypot(h, r0 - r1))
    return np.maximum(a, np.maximum(c[2] - p[2], p[2] - c[2] - h))
def sphere(p, c, r): return np.sqrt(sum((p[i] - c[i]) ** 2 for i in range(3))) - r
def torus(p, c, R, r):  # stands upright, hole facing the front
    return np.hypot(np.hypot(p[0] - c[0], p[2] - c[2]) - R, p[1] - c[1]) - r
def wedge(p, c, hu, hv, h):  # gable roof, ridge runs front to back
    k = h / np.hypot(h, hu); a = ((p[2] - c[2]) - h * (1 - np.abs(p[0] - c[0]) / hu)) * (hu / np.hypot(h, hu))
    return np.maximum(a, np.maximum(np.abs(p[1] - c[1]) - hv, c[2] - p[2]))
def extrude(d2, p, v, hv): return np.maximum(d2, np.abs(p[1] - v) - hv)
def rbox2(x, y, cx, cy, hx, hy, r):
    a, b = np.abs(x - cx) - hx + r, np.abs(y - cy) - hy + r
    return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r

class Scene:
    """Union of parts. Each part: (distance, material). A material is a ramp, or a function of position giving ramps. lift brightens or darkens."""
    def __init__(self, p): self.p = p; self.d = np.full(p[0].shape, 1e9); self.m = np.zeros(p[0].shape, int); self.l = np.zeros(p[0].shape)
    def add(self, d, mat, lift=0.0):
        k = d < self.d; self.d = np.where(k, d, self.d); self.m = np.where(k, mat, self.m); self.l = np.where(k, lift, self.l); return self
    def cut(self, d, mat, lift=0.0):
        k = -d > self.d; self.d = np.where(k, -d, self.d); self.m = np.where(k, mat, self.m); self.l = np.where(k, lift, self.l); return self

def to_model(x, y, d):
    """World position on a tile (relative to the tile middle) to model u, v, for an object placed facing direction d (0 = -x, 1 = +y, 2 = +x, 3 = -y)."""
    X, Y = [(x, y), (-y, x), (-x, -y), (y, -x)][d]   # inverse of the game's own rotation
    return -Y, -X

def render(model, d, top=90, ss=4, tile=(0, 0), clip=None, half=32, scale=1):
    """Returns (index image, x offset, y offset). tile = model u, v of the tile being drawn, clip = cut to that tile (scenery larger than one tile), scale = zoom out."""
    W, H = half * 2, top + 34
    sx, sy = np.meshgrid((np.arange(W * ss) + 0.5) / ss - half, (np.arange(H * ss) + 0.5) / ss - top); sx, sy = sx.ravel() * scale, sy.ravel() * scale
    # A point on this screen ray at height z = 0, then walk along (-1, -1, -1) from well above.
    bx, by = sy - sx / 2, sy + sx / 2; n = len(sx); t = np.full(n, 110.0); hit = np.zeros(n, bool); live = np.arange(n)
    def ev(x, y, z):
        u, v = to_model(x - 16, y - 16, d); s = model((u + tile[0], v + tile[1], z)); dd = s.d
        if clip is not None: dd = np.maximum(dd, np.maximum(np.abs(u) - clip, np.abs(v) - clip))
        return dd, s
    for _ in range(260):
        dd, _s = ev(bx[live] + t[live], by[live] + t[live], t[live]); h = dd < 0.03; hit[live[h]] = True; t[live] -= np.where(h, 0, np.maximum(dd, 0.03) * 0.55)
        live = live[~h]; live = live[t[live] > -2]
        if not len(live): break
    k = np.flatnonzero(hit & (t > -0.6)); x, y, z = bx[k] + t[k], by[k] + t[k], t[k]; e = 0.08
    _, s = ev(x, y, z); mat, lift = s.m, s.l
    g = np.stack([ev(x + e, y, z)[0] - ev(x - e, y, z)[0], ev(x, y + e, z)[0] - ev(x, y - e, z)[0], ev(x, y, z + e)[0] - ev(x, y, z - e)[0]]); g /= np.linalg.norm(g, axis=0) + 1e-9
    lam = np.clip(LIGHT @ g, 0, 1); lit = np.ones(len(k)); q = np.full(len(k), 0.8)
    for _ in range(26):  # shadow ray
        dd, _s = ev(x + g[0] * .3 + LIGHT[0] * q, y + g[1] * .3 + LIGHT[1] * q, z + g[2] * .3 + LIGHT[2] * q); lit = np.minimum(lit, np.clip(5 * dd / q + .25, 0, 1)); q += np.clip(dd, 0.35, 5)
    shade = 0.30 + 0.62 * lam * (0.35 + 0.65 * lit) + lift + 0.05 * np.clip(g[2], 0, 1)
    shade = np.where(lift > 5, lift - 10 + 0.06 * lam, shade)  # GLOW + x: lights itself, like fire
    M = np.zeros(n, int); S = np.zeros(n); M[k] = np.maximum(mat, 1); S[k] = shade
    M = M.reshape(H, ss, W, ss).transpose(0, 2, 1, 3).reshape(H, W, -1); S = S.reshape(H, ss, W, ss).transpose(0, 2, 1, 3).reshape(H, W, -1)
    out = np.zeros((H, W), np.uint8)
    for r, c in zip(*np.nonzero((M > 0).sum(2) >= ss * ss / 2)):
        v, cnt = np.unique(M[r, c][M[r, c] > 0], return_counts=True); m = v[cnt.argmax()]; a = S[r, c][M[r, c] == m].mean()
        out[r, c] = 1 if m == 1000 else m + int(np.clip(round(a * 11 + BAYER[r % 4, c % 4] * 0.75), 0, 11))
    return out, -half, -top

def trim(im):
    a, x, y = im; r, c = np.flatnonzero(a.any(1)), np.flatnonzero(a.any(0))
    if not len(r): return np.zeros((1, 1), np.uint8), 0, 0
    return a[r[0]:r[-1] + 1, c[0]:c[-1] + 1], int(x + c[0]), int(y + r[0])

def save(a, path):
    im = Image.fromarray(np.asarray(a, np.uint8), "P"); im.putpalette([v for c in PALETTE for v in c]); im.save(path, "PNG", transparency=0)
def rgba(a):
    lut = np.array([(*c, 255) for c in PALETTE], np.uint8); lut[0] = 0; return Image.fromarray(lut[np.asarray(a)], "RGBA")
