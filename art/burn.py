"""OpenRCT2: BurnTheChat Edition. A burning version of the logo, still and animated, plus a burning chat-bubble icon."""
from logo import *
from scipy.ndimage import binary_fill_holes
FIRE, DARK = 166, 58                       # bright red ramp for flames, near-black maroon for outlines
BADGE, EDITION = "RCT2", "BurnTheChat Edition"
TAU = 2 * np.pi

def flames(shape, roots, phase, scale=1.0):
    """Cartoon flames. roots: (x, y, height, half width, seed). Returns [outer, orange, yellow, core] masks that loop as phase goes 0..1."""
    H, W = shape; Y, X = (np.mgrid[0:H * 2, 0:W * 2] + .5) / 2; layers = []
    for k in (1.0, .74, .50, .27):
        m = np.zeros((H * 2, W * 2), bool)
        for rx, ry, h, w, s in roots:
            win = np.s_[max(0, int((ry - h * 1.25) * 2)):int((ry + h * .5) * 2), max(0, int((rx - w * 2 - 8) * 2)):int((rx + w * 2 + 8) * 2)]; y, x = Y[win], X[win]
            hh = h * k * (1 + .16 * np.sin(TAU * (phase + s))) * scale; ww = w * (.35 + .65 * k) * scale; t = (ry - y) / hh; q = np.clip(t, 0, 1)
            cx = rx + (2.6 * np.sin(TAU * (q * .8 - phase + s * 3)) * q + 5 * (s - .4) * q * q) * scale
            m[win] |= (t > -.35) & (t < 1) & (np.abs(x - cx) < ww * (1 - q) ** .72 * (1 + .35 * np.sin(np.pi * q)))
        layers.append(m.reshape(H, 2, W, 2).mean((1, 3)) >= .5)
    return layers
def paint_flames(out, layers, edge=2):
    put(out, binary_dilation(layers[0], disc(edge)), DARK)
    for m, c in zip(layers, (FIRE + 5, ORANGE + 6, YELLOW + 7, YELLOW + 10)): put(out, m, c)
def tops(mask, step, rng, lo, hi, w, inset=7):
    """Flame roots along the top edge of a mask."""
    r = []
    for x in range(int(np.flatnonzero(mask.any(0))[0]) + 3, int(np.flatnonzero(mask.any(0))[-1]) - 1, step):
        c = np.flatnonzero(mask[:, x]); 
        if len(c): r.append((x + rng.uniform(-1.5, 1.5), c[0] + inset, rng.uniform(lo, hi) + inset, w * rng.uniform(.8, 1.2), rng.rand()))
    return r
def embers(out, rng, n, box, phase):
    x0, x1, y0, y1 = box
    for _ in range(n):
        s, x, k = rng.rand(), rng.uniform(x0, x1), rng.randint(1, 3); p = (s + phase) % 1; px, py = int(x + 4 * np.sin(TAU * (p + s))), int(y1 + (y0 - y1) * p)
        if p < .88 and 0 <= py < out.shape[0] - 2 and 0 <= px < out.shape[1] - 2 and not out[py:py + k, px:px + k].any(): out[py:py + k, px:px + k] = (YELLOW + 8, ORANGE + 6, FIRE + 6)[min(2, int(p * 3))]
def bubble(W, H, cx, cy, hx, hy, r, g=0):
    y, x = (np.mgrid[0:H * 4, 0:W * 4] + .5) / 4; a, b = np.abs(x - cx) - hx + r + g, np.abs(y - cy) - hy + r + g
    body = np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) < r; tx = x - (cx - hx * .62); tail = (tx > g) & (tx < 17 - 1.6 * g) & (y > cy) & (y < cy + hy + 14 - 2.2 * g - tx * .95)
    return (body | tail).reshape(H, 4, W, 4).mean((1, 3)) >= .5

@functools.lru_cache(None)
def letters(W, H):
    x0, w = 12, 222
    def bend(x, y, tw, th): t = (x - x0) / w; s = np.sin(np.pi * np.clip(t, 0, 1)); top = 46 + 9 * s - 8 * t; bot = 136 - 9 * s + 2 * t; return t * tw, (y - top) / (bot - top) * th
    m, _, _ = warp_text("Open", "BRLNSB.TTF", 100, W, H, bend, 7); e, _, _ = warp_text(EDITION, "ariblk.ttf", 19, W, H, lambda x, y, tw, th: (x - W / 2 + tw / 2, y - 198), 1)
    b, _, _ = warp_text(BADGE, "BRLNSB.TTF", 42, W, H, lambda x, y, tw, th: (x - 176 + tw / 2, y - 149 + th / 2), 2); return m, b, e

def full(phase=0.0):
    W, H = 264, 224; out = np.zeros((H, W), np.uint8); yy, xx = np.mgrid[0:H, 0:W]; m, badge, ed = letters(W, H); ext = np.zeros_like(m)
    for k in range(1, 11): ext |= np.roll(np.roll(m, k, 0), k // 2, 1)
    paint_flames(out, flames((H, W), tops(m, 9, np.random.RandomState(11), 16, 40, 7), phase))
    put(out, binary_fill_holes(binary_dilation(ext | binary_dilation(m, disc(3)), disc(2))), DARK); put(out, ext, ramp(RED, .42 - (yy - 60) / 420))
    # letters: white hot at the bottom, red at the top, with a flickering edge between the bands
    lick = 5 * np.sin(xx * .33 + TAU * phase) * np.sin(xx * .11 - TAU * phase) + 3 * np.sin(xx * .71 + 2 * TAU * phase); t = np.clip((yy - 42 + lick) / 92, 0, 1)
    face = np.where(t < .30, ramp(FIRE, .40 + t * .75), np.where(t < .60, ramp(ORANGE, .36 + (t - .30) * 1.15), ramp(YELLOW, .56 + (t - .60) * 1.1))); put(out, m, face); put(out, m & ~np.roll(m, 1, 0), YELLOW + 10)
    # the burning chat bubble
    g = (W, H, 176, 149, 66, 25, 12); b0 = bubble(*g); paint_flames(out, flames((H, W), tops(b0, 8, np.random.RandomState(5), 9, 20, 5.5, 8), (phase + .4) % 1), 2)
    put(out, binary_dilation(b0, disc(1)), NAVY); put(out, b0, NAVY); put(out, bubble(*g, 2.5), ramp(TEAL, .74 - (yy - 124) / 60 * .40)); rim = bubble(*g, 2.5) & ~bubble(*g, 4.2) & (yy < 146); put(out, rim, ORANGE + 8)
    put(out, binary_dilation(badge, disc(3)), NAVY); put(out, np.roll(badge, 2, 0) | np.roll(badge, 1, 0), GREY + 7); put(out, badge, GREY + 11)
    # edition line
    put(out, binary_dilation(ed, disc(3)), DARK); put(out, ed, ramp(YELLOW, 1.0 - (yy - 198) / 18 * .34, .6))
    embers(out, np.random.RandomState(3), 20, (14, 246, 2, 74), phase); return out

def title(phase=0.0):
    """The logo for the game's own title screen, redrawn to fit the 232 x 136 corner the game gives it."""
    W, H = 232, 136; out = np.zeros((H, W), np.uint8); yy, xx = np.mgrid[0:H, 0:W]; x0, w = 8, 190
    def bend(x, y, tw, th): t = (x - x0) / w; s = np.sin(np.pi * np.clip(t, 0, 1)); top = 27 + 6 * s - 4 * t; bot = 90 - 6 * s + t; return t * tw, (y - top) / (bot - top) * th
    m, _, _ = warp_text("Open", "BRLNSB.TTF", 80, W, H, bend, 6); ext = np.zeros_like(m); g = (W, H, 177, 94, 50, 16, 9); b0 = bubble(*g)
    badge, _, _ = warp_text(BADGE, "BRLNSB.TTF", 31, W, H, lambda x, y, tw, th: (x - 177 + tw / 2, y - 94 + th / 2), 2); ed, _, _ = warp_text(EDITION, "ariblk.ttf", 17, W, H, lambda x, y, tw, th: (x - W / 2 + tw / 2, y - 118), 1)
    for k in range(1, 8): ext |= np.roll(np.roll(m, k, 0), k // 2, 1)
    paint_flames(out, flames((H, W), tops(m, 8, np.random.RandomState(11), 10, 24, 6), phase))
    put(out, binary_fill_holes(binary_dilation(ext | binary_dilation(m, disc(2)), disc(2))), DARK); put(out, ext, ramp(RED, .42 - (yy - 40) / 320))
    lick = 4 * np.sin(xx * .38 + TAU * phase) * np.sin(xx * .13 - TAU * phase) + 2 * np.sin(xx * .8 + 2 * TAU * phase); t = np.clip((yy - 25 + lick) / 64, 0, 1)
    put(out, m, np.where(t < .30, ramp(FIRE, .40 + t * .75), np.where(t < .60, ramp(ORANGE, .36 + (t - .30) * 1.15), ramp(YELLOW, .56 + (t - .60) * 1.1)))); put(out, m & ~np.roll(m, 1, 0), YELLOW + 10)
    paint_flames(out, flames((H, W), tops(b0, 7, np.random.RandomState(5), 7, 14, 4.5, 7), (phase + .4) % 1), 1)
    put(out, binary_dilation(b0, disc(1)), NAVY); put(out, bubble(*g, 2), ramp(TEAL, .74 - (yy - 76) / 40 * .40)); put(out, bubble(*g, 2) & ~bubble(*g, 3.4) & (yy < 90), ORANGE + 8)
    put(out, binary_dilation(badge, disc(2)), NAVY); put(out, np.roll(badge, 1, 0), GREY + 7); put(out, badge, GREY + 11)
    put(out, binary_dilation(ed, disc(2)), DARK); put(out, ed, ramp(YELLOW, 1.0 - (yy - 118) / 15 * .34, .6)); return out

def icon(phase=0.0):
    n = 64; out = np.zeros((n, n), np.uint8); a = mark(64, -phase); b = np.zeros((n, n), bool); sm = np.asarray(Image.fromarray(a).resize((46, 46), 0)); rng = np.random.RandomState(8)
    b[18:64, 9:55] = sm > 0; paint_flames(out, flames((n, n), tops(b, 6, rng, 6, 12, 4.5, 8), phase), 1); a50 = np.zeros_like(out); a50[18:64, 9:55] = sm; put(out, a50 > 0, a50); return out

def gif(frames, k, path):
    """Palette-exact GIF: every colour is already one of the game's 256, and index 0 is transparent."""
    ims = []
    for f in frames: im = Image.fromarray(f, "P"); im.putpalette([v for c in PALETTE for v in c]); ims.append(im.resize((im.width * k, im.height * k), 0))
    ims[0].save(path, save_all=True, append_images=ims[1:], duration=80, loop=0, disposal=2, transparency=0, optimize=False)
def build():
    d = os.path.join(HERE, "logo"); os.makedirs(d, exist_ok=True); f = full(); big(f, 4).save(f"{d}/burnthechat.png"); big(f, 1).save(f"{d}/burnthechat-1x.png"); big(icon(), 8).save(f"{d}/burnthechat-icon.png")
    gif([full(k / 12) for k in range(12)], 3, f"{d}/burnthechat.gif"); gif([icon(k / 12) for k in range(12)], 4, f"{d}/burnthechat-icon.gif"); big(title(), 4).save(f"{d}/burnthechat-title.png"); print("built art/logo/burnthechat*")
if __name__ == "__main__": build()
