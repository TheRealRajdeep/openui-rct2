// Puts our logo on the game's own title screen. The game draws that logo from data/g2.dat, so we start it with a copy of its
// data folder (big folders are links, not copies) where that one picture is replaced. The installed game is never changed.
import fs from "node:fs"; import path from "node:path";
const LOGO = 2, TITLE = 3, HEAD = 8, ENTRY = 16; // sprite numbers in g2.dat (SPR_G2_LOGO, SPR_G2_TITLE), then header and entry sizes in bytes

/** g2.dat is: sprite count, data size, one 16-byte entry per sprite (offset, width, height, x, y, flags, zoom), then the pixels. */
export function patchLogo(g2, logo) {
  const count = g2.readUInt32LE(0), size = g2.readUInt32LE(4), w = logo.readUInt16LE(0), h = logo.readUInt16LE(2), pixels = logo.subarray(4), end = HEAD + count * ENTRY;
  const old = (i) => [g2.readInt16LE(HEAD + i * ENTRY + 4), g2.readInt16LE(HEAD + i * ENTRY + 6)].join("x");
  if (g2.length !== end + size || old(LOGO) !== "128x128" || old(TITLE) !== "126x116") throw new Error("this version of the game keeps its logo somewhere else");
  if (pixels.length !== w * h) throw new Error("art/out/title.bin is damaged, run npm run art");
  const head = Buffer.from(g2.subarray(0, end)); head.writeUInt32LE(size + pixels.length + 1, 4);
  const entry = (i, offset, w, h, x, y) => { const p = HEAD + i * ENTRY; head.writeUInt32LE(offset, p); [w, h, x, y].forEach((v, k) => head.writeInt16LE(v, p + 4 + k * 2)); head.writeUInt16LE(1, p + 12); head.writeInt16LE(0, p + 14); };
  entry(LOGO, size, w, h, -2, -2); entry(TITLE, size + pixels.length, 1, 1, 0, 0); // the game draws at 2,2; the second picture becomes one clear pixel
  return Buffer.concat([head, g2.subarray(end), pixels, Buffer.alloc(1)]);
}

/** Returns the extra game arguments, or none if anything goes wrong: a missing logo must never stop the game from starting. */
export function skinArgs(game, dest, logoFile) {
  try {
    const src = path.join(path.dirname(game), "data"); fs.mkdirSync(dest, { recursive: true });
    for (const e of fs.readdirSync(src, { withFileTypes: true })) {
      const from = path.join(src, e.name), to = path.join(dest, e.name);
      if (!e.isDirectory()) { if (e.name !== "g2.dat") fs.copyFileSync(from, to); continue; }
      const now = fs.lstatSync(to, { throwIfNoEntry: false }); if (now && path.resolve(fs.readlinkSync(to)) === path.resolve(from)) continue;
      if (now) fs.unlinkSync(to); fs.symlinkSync(from, to, "junction");
    }
    fs.writeFileSync(path.join(dest, "g2.dat"), patchLogo(fs.readFileSync(path.join(src, "g2.dat")), fs.readFileSync(logoFile)));
    return ["--openrct2-data-path", dest];
  } catch (e) { console.error("The title screen keeps its normal logo: " + e.message); return []; }
}
