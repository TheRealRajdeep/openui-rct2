"""Shiro, the OpenUI mascot, and the icons that go with them: the title screen logo and every picture in our windows. Turns the pictures made with Gemini (art/gemini/)
into sprites: read the real pixels, drop the magenta, shrink if needed, and match the game's palette."""
from logo import *
SOURCE, CELL = os.path.join(HERE, "gemini", "shiro-logo-source.png"), 8.05
FIXED = list(range(10, 230))                                               # 230 and up are animated (water, sparkle) or black in the game
SAFE = [i for i in FIXED if not (46 <= i <= 57 or 202 <= i <= 213)]       # for plugin windows, which also recolour these two ramps
PAL = np.array(PALETTE, float)[:, :3]

def pixels(path=SOURCE, cell=CELL):
    """The picture at its true size, one value per drawn pixel: RGB, and which pixels are part of the logo."""
    a = np.asarray((path if isinstance(path, Image.Image) else Image.open(path)).convert("RGB")).astype(float); h, w = max(1, int(a.shape[0] / cell + .2)), max(1, int(a.shape[1] / cell + .2)); out = np.zeros((h, w, 3))
    for y in range(h):
        for x in range(w): cy, cx = int((y + .5) * cell), int((x + .5) * cell); out[y, x] = np.median(a[max(cy - 2, 0):cy + 3, max(cx - 2, 0):cx + 3].reshape(-1, 3), 0)
    r, g, b = out[..., 0], out[..., 1], out[..., 2]; keep = ~((r - g > 90) & (b - g > 90) & (b > 130))
    out[..., 2] = np.where(r > g, np.minimum(b, g + .45 * (r - g)), b); return out, keep  # no magenta tint on the outlines
def lab(c):
    c = np.asarray(c, float) / 255; c = np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92) @ np.array([[.4124, .2126, .0193], [.3576, .7152, .1192], [.1805, .0722, .9505]]) / [.9505, 1, 1.089]
    f = np.where(c > .008856, np.cbrt(c), 7.787 * c + 16 / 116); return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)
def match(rgb, keep, colours=FIXED):
    d = ((lab(rgb)[..., None, :] - lab(PAL[colours])) ** 2).sum(-1); return np.where(keep, np.array(colours)[d.argmin(-1)], 0).astype(np.uint8)
def shrink(rgb, keep, k, colours=FIXED):
    """Area-average to k x size. The background never mixes into the edges."""
    if k == 1: return match(rgb, keep, colours)
    h, w = keep.shape; H, W = round(h * k), round(w * k)
    def axis(n, N): e = np.linspace(0, n, N + 1); i = np.arange(n); return np.clip(np.minimum(e[1:, None], i + 1) - np.maximum(e[:-1, None], i), 0, None) / (n / N)
    A, B = axis(h, H), axis(w, W); cov = A @ keep @ B.T; c = np.stack([A @ (rgb[..., i] * keep) @ B.T for i in range(3)], -1) / np.maximum(cov, 1e-6)[..., None]; return match(c, cov > .5, colours)
def title():
    """The whole logo, as large as fits 232 x 136."""
    rgb, keep = pixels(); ys, xs = np.nonzero(keep); b = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; h, w = keep[b].shape
    a = shrink(rgb[b], keep[b], min(232 / w, 136 / h, 1)); out = np.zeros((136, 232), np.uint8); out[4:4 + a.shape[0], :a.shape[1]] = a[:132]; return out
PANELS = os.path.join(HERE, "gemini", "panels")
def faces():
    """The six heads for the Park advisor bar, 60 x 46 each and pixel for pixel: happy, blink, look right, look left, excited, worried."""
    rgb, keep = pixels(os.path.join(PANELS, "shiro-faces.png"), 12.25); cells = [np.s_[y + 7:y + 53, x + 2:x + 62] for y in (0, 64) for x in (0, 64, 128)]
    return [match(rgb[c], keep[c], SAFE) for c in cells]
def centred(a, W, H):
    """Crops a sprite to its contents and centres it on a W x H canvas."""
    ys, xs = np.nonzero(a); a = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; h, w = a.shape; assert h <= H and w <= W, (w, h); out = np.zeros((H, W), np.uint8); y, x = (H - h) // 2, (W - w) // 2; out[y:y + h, x:x + w] = a; return out
def sheet(name, cell, cols, rows, size, W, H):
    """Cuts a sheet with size x size drawn pixels per picture into W x H sprites."""
    rgb, keep = pixels(os.path.join(PANELS, name), cell); a = match(rgb, keep, SAFE); return [centred(a[y * size:(y + 1) * size, x * size:(x + 1) * size], W, H) for y in range(rows) for x in range(cols)]
def guests(): return sheet("guest-problems.png", 9.125, 4, 3, 64, 48, 46)   # in the order of the prompt, see GUESTS in brand.js
def poses(): return sheet("shiro-at-work.png", 10.24, 2, 2, 100, 84, 82)    # building, finished, went wrong, asleep
def buttons():
    """Problems, inspect, design, ask: 28 x 26 each. Gemini drew every icon with its own pixel size, so each is read on its own grid."""
    a = Image.open(os.path.join(PANELS, "button-icons.png")).convert("RGB"); out = []
    for k, cell, scale in ((0, 42.67, 1), (1, 28.8, 1), (2, 21.34, .74), (3, 42.67, 1)):
        q = np.asarray(a.crop((k % 2 * 1024, k // 2 * 1024, k % 2 * 1024 + 1024, k // 2 * 1024 + 1024))).astype(float); ys, xs = np.nonzero(np.abs(q - [255, 0, 255]).sum(2) > 200); q = q[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        rgb, keep = pixels(Image.fromarray(q.astype(np.uint8)), cell); out.append(centred(shrink(rgb, keep, scale, SAFE), 28, 26))
    return out
def header(W=298):
    """The strip along the top of an answer window. Drawn 256 wide; the plain sky in the middle is stretched to fit the window."""
    rgb, keep = pixels(os.path.join(PANELS, "panel-header.png"), 11.957); a = match(rgb, keep, SAFE); sky = np.median(rgb[keep], 0); a[keep & (np.abs(rgb - sky).sum(2) < 30)] = TEAL  # one flat, properly teal colour
    ys = np.flatnonzero((a > 0).all(1)); a = a[ys[0]:ys[-1] + 8]; cut = 110
    return np.hstack([a[:, :cut], np.repeat(a[:, cut:cut + 1], W - a.shape[1], 1), a[:, cut:]])
def build():
    """art/out/title.bin for skin.js: width and height (uint16 LE), then one palette index per pixel, 0 = transparent."""
    a = title(); os.makedirs(os.path.join(HERE, "out"), exist_ok=True); open(os.path.join(HERE, "out", "title.bin"), "wb").write(np.array(a.shape[::-1], "<u2").tobytes() + a.tobytes())
    big(a, 4).save(os.path.join(HERE, "logo", "shiro-title.png")); print("built art/out/title.bin, art/logo/shiro-title.png")
if __name__ == "__main__": build()
