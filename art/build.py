"""Builds every asset:  python art/build.py [objects|ui|logo|burn|shiro]
objects -> art/out/*.parkobj (custom park objects), ui -> plugin/src/art.js (sprites for the plugin's windows), logo and burn -> art/logo/*, shiro -> the title screen logo"""
import base64, functools, io, json, sys, zipfile
from concurrent.futures import ProcessPoolExecutor
import models, logo, burn, shiro
from render import *

OUT = os.path.join(HERE, "out"); ROOT = os.path.dirname(HERE)
CREDIT = {"authors": ["OpenUI Park"], "version": "1.0", "sourceGame": "custom"}
STALLS = {  # id: model, name, description, ride type, what it sells, clearance
    "openui.ride.ask_kiosk": ("ask_kiosk", "Ask the Park Kiosk", "A kiosk with an answer for everything, plus maps and umbrellas", "information_kiosk", ["map", "umbrella"], 56),
    "openui.ride.token_donuts": ("token_donuts", "Token Donuts", "Freshly iced doughnuts, priced per token", "food_stall", "doughnut", 56),
    "openui.ride.cache_flush": ("cache_flush", "Cache Flush Toilets", "Toilets that clear everything, every time", "toilets", None, 32)}
SIGNS = {  # id: model, name, tiles wide, clearance, sprite height, preview zoom-out, price
    "openui.scenery_large.park_sign": ("park_sign", "OpenUI Park Sign", 5, 48, 60, 2.7, 60),
    "openui.scenery_large.burn_sign": ("burn_sign", "BurnTheChat Billboard", 4, 88, 96, 2.2, 80)}

def job(a): name, d, kw = a; return render(getattr(models, name), d, **kw)
def png(a): b = io.BytesIO(); save(a, b); return b.getvalue()
def vignette(im):
    """112 x 112 build-menu picture: the object on grass, with a path leading up to its front (direction 2, facing bottom left)."""
    a, x0, y0 = im; y, x = np.mgrid[0:112, 0:112]; sx, sy = x - 60, y - 62; wx, wy = sy - sx / 2, sy + sx / 2; rng = np.random.RandomState(7); n = rng.rand(112, 112)
    out = GREEN + 2 + (n * 2.6).astype(int) + ((np.floor(wx / 32) + np.floor(wy / 32)) % 2 == 0); path = (wx > 32) & (wx < 64)  # a path running past the front
    out = np.where(path, SAND + 4 + (n * 2.4).astype(int), out); out = np.where(((np.abs(wx - 33) < 1.2) | (np.abs(wx - 63) < 1.2)), BROWN + 8, out)
    shadow = (wx > 0) & (wx < 32) & (wy > 24) & (wy < 44); out = np.where(shadow, GREEN + 1, out); h, w = a.shape
    for r in range(h):
        for c in range(w):
            if a[r, c]: out[r + y0 + 62, c + x0 + 60] = a[r, c]
    return out.astype(np.uint8)
def pack(id, doc, images):
    """images: list of (name, pixels, x, y)."""
    os.makedirs(OUT, exist_ok=True); doc["images"] = [{"path": f"images/{n}.png", "x": x, "y": y, "palette": "keep"} for n, _, x, y in images]
    with zipfile.ZipFile(os.path.join(OUT, id + ".parkobj"), "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("object.json", json.dumps({"id": id, **CREDIT, **doc}, indent=2))
        for n, a, _, _ in {i[0]: i for i in images}.values(): z.writestr(f"images/{n}.png", png(a))
    print("built", id, len(images), "images")

def objects(pool):
    keys = [(i, d) for i in STALLS for d in range(4)]; done = dict(zip(keys, pool.map(job, [(STALLS[i][0], d, {"top": 70}) for i, d in keys])))
    for id, (_, name, desc, kind, sells, clear) in STALLS.items():
        r = [trim(done[id, d]) for d in range(4)]; names = ["ne", "se", "sw", "nw"]; doc_img = [("preview", vignette(r[2]), 0, 0)] * 3
        if kind == "toilets":
            # The game draws toilets as [door interior 2, back 3, back 0, door interior 1, front 2, front 1] so guests can walk in behind the door frame.
            def split(d): a, x, y = r[d]; return [("door_" + names[d], *trim((np.where(a == 1, GREY, 0).astype(np.uint8), x, y))), ("front_" + names[d], np.where(a == 1, 0, a), x, y)]
            (i2, f2), (i1, f1) = split(2), split(1); doc_img += [i2, (names[3], *r[3]), (names[0], *r[0]), i1, f2, f1]
        else: doc_img += [(names[d], np.where(r[d][0] == 1, GREY, r[d][0]), *r[d][1:]) for d in range(4)]
        props = {"type": kind, "category": "stall", "clearance": clear, "disablePainting": True, "carsPerFlatRide": 1, "carColours": [[["black", "black", "black"]]]}
        if sells: props["sells"] = sells
        pack(id, {"objectType": "ride", "properties": props, "strings": {"name": {"en-GB": name}, "description": {"en-GB": desc}}}, doc_img)
    for id, spec in SIGNS.items(): sign(pool, id, *spec)
def sign(pool, id, model, name, n, clear, top, zoom, price):
    jobs = [(model, d, {"top": 46, "half": 32, "scale": zoom}) for d in range(4)] + [(model, d, {"top": top, "tile": (16 * (n - 1) - 32 * i, 0), "clip": 16}) for i in range(n) for d in range(4)]
    im = [trim(i) for i in pool.map(job, jobs)]; imgs = [(f"preview{d}", im[d][0], im[d][1], im[d][2] + 44) for d in range(4)] + [(f"t{k // 4}_{k % 4}", *i) for k, i in enumerate(im[4:])]
    pack(id, {"objectType": "scenery_large", "properties": {"price": price, "removalPrice": -price // 2, "cursor": "CURSOR_ENTRANCE_DOWN", "isPhotogenic": True,
        "tiles": [{"x": 0, "y": 32 * i, "clearance": clear, "hasSupports": False} for i in range(n)]}, "strings": {"name": {"en-GB": name}}}, imgs)

def ui(_):
    """Sprites for the plugin's windows."""
    art = {"faces": shiro.faces(), "guests": shiro.guests(), "poses": shiro.poses(), "buttons": shiro.buttons(), "header": [shiro.header()]}
    with open(os.path.join(ROOT, "plugin", "src", "art.js"), "w") as f: f.write("// Generated by art/build.py from the pictures in art/gemini/panels. Palette PNGs.\nexport const ART = " + json.dumps({k: [base64.b64encode(png(a)).decode() for a in v] for k, v in art.items()}) + ";\n")
    print("built plugin/src/art.js")

if __name__ == "__main__":
    want = sys.argv[1:] or ["objects", "ui", "logo", "burn", "shiro"]
    with ProcessPoolExecutor() as pool:
        for w in want: {"objects": objects, "ui": ui, "logo": lambda _: logo.build(), "burn": lambda _: burn.build(), "shiro": lambda _: shiro.build()}[w](pool)
