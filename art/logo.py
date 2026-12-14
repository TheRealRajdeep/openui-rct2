"""The OpenUI Park logo and mark, drawn as pixel art in the RCT2 palette."""
import functools
from render import *
from PIL import ImageDraw, ImageFont
from scipy.ndimage import binary_dilation, map_coordinates
K = 8  # supersampling for clean pixel edges

def down(mask): h, w = mask.shape; return mask.reshape(h // K, K, w // K, K).mean((1, 3)) > .5
def ramp(base, t, dither=1.0):
    h, w = t.shape; y, x = np.mgrid[0:h, 0:w]; return (base + np.clip(np.round(t * 11 + BAYER[y % 4, x % 4] * dither), 0, 11)).astype(np.uint8)
def disc(r): y, x = np.mgrid[-r:r + 1, -r:r + 1]; return x * x + y * y <= r * r + r * .6
def put(dst, mask, val): dst[mask] = (val if np.isscalar(val) else val[mask])

def track(dst, pts, gauge=5, tie=5):
    """Rails and ties along a path given at high resolution, seen side on."""
    P = np.array(pts); s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; q = np.arange(0, s[-1], .25); X, Y = np.interp(q, s, P[:, 0]), np.interp(q, s, P[:, 1]); tx, ty = np.gradient(X), np.gradient(Y); l = np.hypot(tx, ty) + 1e-9; nx, ny = ty / l, -tx / l
    H, W = dst.shape
    def dot(x, y, c, r=1):
        x, y = int(round(x)), int(round(y))
        for a in range(r):
            for b in range(r):
                if 0 <= y + a < H and 0 <= x + b < W: dst[y + a, x + b] = c
    for i in range(len(q)):
        for o in (-1, gauge + 1): dot(X[i] + nx[i] * o - 1, Y[i] + ny[i] * o - 1, NAVY, 4)
    for i in range(0, len(q), tie * 4):
        for o in np.arange(0, gauge, .4): dot(X[i] + nx[i] * o, Y[i] + ny[i] * o, YELLOW + 3, 2)
    for i in range(len(q)): dot(X[i], Y[i], YELLOW + 5, 2); dot(X[i] + nx[i] * gauge, Y[i] + ny[i] * gauge, YELLOW + 8, 2)
    return X, Y, nx, ny, q

def mark(n=32, phase=0.0):
    """Speech bubble holding a coaster loop. Designed on a 32 px grid, so n should be a multiple of 32."""
    k = n / 32; ss = 6; y, x = (np.mgrid[0:n * ss, 0:n * ss] + .5) / ss / k
    def bub(g): a, b = np.abs(x - 16) - 14.6 + 5 + g, np.abs(y - 13.6) - 12.2 + 5 + g; body = np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) < 5; tail = (x > 6.6 + g) & (x < 14.4 - g * 1.6) & (y > 20) & (y < 31.4 - g * 1.7 - (x - 6.6)); return body | tail
    f = lambda m: m.reshape(n, ss, n, ss).mean((1, 3)) >= .5
    yy, xx = np.mgrid[0:n, 0:n]; out = np.zeros((n, n), np.uint8); put(out, f(bub(0)), NAVY); put(out, f(bub(1.1)), ramp(TEAL, .78 - yy / n * .45))
    put(out, f(bub(1.1) & ~bub(2.1) & (y < 12)), TEAL + 10)
    cx, cy, R = 16, 12.6, 7.2; r = np.hypot(x - cx, y - cy); ring = np.abs(r - R) < 1.0; base = (np.abs(y - (cy + R)) < 1.0) & (np.abs(x - cx) < 12.2)
    put(out, f((np.abs(r - R) < 1.9) | ((np.abs(y - (cy + R)) < 1.9) & (np.abs(x - cx) < 12.9))), TEAL + 1); put(out, f(ring | base), YELLOW + 8)
    put(out, f(ring & (y > cy + 3) & (r > R)), YELLOW + 7)
    for i, c in enumerate((RED, GREY, GREY)):  # the train, running inside the loop
        a = np.pi / 2 - 2 * np.pi * phase - 2.2 + i * .62; px, py = cx + (R - .6) * np.cos(a), cy + (R - .6) * np.sin(a); e = np.hypot(x - px, y - py); put(out, f(e < 2.5), NAVY); put(out, f(e < 1.75), (174 if i == 0 else 172)); 
    return out

def warp_text(text, font, size, W, H, fn, gap=0):
    """Text mask at K x size, bent by fn(x, y) -> source x, y (all in final pixels, origin at the text's top left)."""
    f = ImageFont.truetype(font, size * K); b = f.getbbox(text); w, h = int(b[2] - b[0] + gap * K * (len(text) - 1)), b[3] - b[1]; im = Image.new("L", (w, h), 0); dr = ImageDraw.Draw(im); q = -b[0]
    for ch in text: dr.text((q, -b[1]), ch, font=f, fill=255); q += f.getlength(ch) + gap * K; src = np.asarray(im) / 255.
    y, x = (np.mgrid[0:H * K, 0:W * K] + .5) / K; sx, sy = fn(x, y, w / K, h / K); return down(map_coordinates(src, [sy * K, sx * K], order=1, cval=0) > .5), w / K, h / K

def full():
    W, H = 264, 176; out = np.zeros((H, W), np.uint8); yy, xx = np.mgrid[0:H, 0:W]
    # coaster behind the letters: lift hill on the left, dive, loop above the U, run out to the right
    p = [(x, 128 - 92 * (1 / (1 + np.exp(-(x - 34) / 9))) if x < 62 else 0) for x in np.arange(27, 62, .5)]; ytop = p[-1][1]
    cx, cy, R = 168, 44, 34; p += [(62 + (cx - 62) * t, ytop + (cy + R - ytop) * (t * t * (3 - 2 * t))) for t in np.linspace(0, 1, 160)]
    p += [(cx + R * np.sin(a) * 1.0 + 5 * a / 6.28, cy + R * np.cos(a)) for a in np.linspace(0, 2 * np.pi, 260)]; p += [(cx + 5 + (258 - cx - 5) * t, cy + R - 34 * (t * t * (3 - 2 * t))) for t in np.linspace(0, 1, 120)]
    X, Y, nx, ny, q = track(out, p, 5, 6)
    s0 = next(i for i in range(len(q)) if X[i] > 150 and Y[i] < 12)  # train over the top of the loop, upside down
    for j in range(5):
        i = s0 + j * 50 - 20; px, py = X[i] + nx[i] * 8.5, Y[i] + ny[i] * 8.5; e = np.maximum(np.abs((xx - px) * -ny[i] + (yy - py) * nx[i]) / 5.2, np.abs((xx - px) * nx[i] + (yy - py) * ny[i]) / 4.2)
        put(out, e < 1.25, NAVY); put(out, e < .95, 166 + (6 if j < 4 else 8)); h = np.hypot(xx - px - nx[i] * 3.6, yy - py - ny[i] * 3.6); put(out, h < 3, NAVY); put(out, h < 2, TAN + 9)
    # letters: bulging towards the right, arched baseline
    x0, w = 14, 236
    def bend(x, y, tw, th): t = (x - x0) / w; top = 66 - 20 * np.sin(np.pi * np.clip(t, 0, 1)) - 8 * t; bot = 138 - 14 * np.sin(np.pi * np.clip(t, 0, 1)) + 4 * t; return t * tw, (y - top) / (bot - top) * th
    m, _, _ = warp_text("OpenUI", "BRLNSB.TTF", 90, W, H, bend, 6)
    ext = np.zeros_like(m)
    for k in range(1, 10): ext |= np.roll(np.roll(m, k, 0), k // 2, 1)
    edge = binary_dilation(m, disc(3)); put(out, binary_dilation(ext | edge, disc(2)), NAVY); put(out, ext, ramp(TEAL, .34 - (yy - 60) / 400)); t = np.clip((yy - 50) / 88, 0, 1)
    face = np.where(t < .30, ramp(GREY, np.full(t.shape, 1.)), ramp(TEAL, 1.12 - t * .78, 1.6)); put(out, m, face)
    put(out, m & ~np.roll(m, 1, 0), GREY + 11)
    # badge
    bx, by = 190, 148; e = ((xx - bx) / 60) ** 2 + ((yy - by) / 24) ** 2; put(out, ((xx - bx) / 63) ** 2 + ((yy - by) / 27) ** 2 < 1, NAVY); put(out, e < 1, ramp(YELLOW, .92 - (yy - by + 24) / 48 * .42, 1.2)); ring = ((xx - bx) / 55) ** 2 + ((yy - by) / 19.5) ** 2; put(out, (ring < 1) & (((xx - bx) / 53.4) ** 2 + ((yy - by) / 18) ** 2 > 1), YELLOW + 3)
    g, tw, th = warp_text("PARK", "BRLNSB.TTF", 34, W, H, lambda x, y, tw, th: (x - bx + tw / 2, y - by + th / 2)); put(out, binary_dilation(g, disc(2)), NAVY); put(out, np.roll(g, 1, 0) | g, GREY + 8); put(out, g, GREY + 11); return out

def big(a, k): im = rgba(a); return im.resize((im.width * k, im.height * k), 0)
def build():
    d = os.path.join(HERE, "logo"); os.makedirs(d, exist_ok=True); f = full(); big(f, 1).save(f"{d}/openui-park-1x.png"); big(f, 4).save(f"{d}/openui-park.png")
    big(mark(32), 1).save(f"{d}/mark-32.png"); big(mark(64), 1).save(f"{d}/mark-64.png"); big(mark(64), 8).save(f"{d}/mark-512.png"); fr = [big(mark(32, -k / 12), 6) for k in range(12)]
    fr[0].save(f"{d}/mark-thinking.gif", save_all=True, append_images=fr[1:], duration=70, loop=0, disposal=2); big(mark(64), 4).save(f"{d}/openui-park.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (256, 256)]); print("built art/logo")
if __name__ == "__main__": build()
