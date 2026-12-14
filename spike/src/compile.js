// Turns parsed blocks into exact track pieces. Pure maths, uses the game's own segment data.
const rot = (x, y, d) => d === 0 ? [x, y] : d === 1 ? [y, -x] : d === 2 ? [-x, -y] : [-y, x];
const STEP = [[-32, 0], [0, 32], [32, 0], [0, -32]];
const M = 16 / 1.5; // z units per metre
const key = (x, y) => x + "," + y;
export function advance(cur, seg) {
  const [ex, ey] = rot(seg.endX, seg.endY, cur.d), d = (cur.d + seg.endDirection) & 3;
  return { x: cur.x + ex + STEP[d][0], y: cur.y + ey + STEP[d][1], z: cur.z + seg.endZ - seg.beginZ, d };
}
export const tilesOf = (cur, seg) => seg.elements.map((e) => { const [x, y] = rot(e.x, e.y, cur.d); return [cur.x + x, cur.y + y]; });
export function compile(blocks, segOf) {
  let cur = { x: 0, y: 0, z: 0, d: 0 }; const pieces = [], used = new Set();
  const put = (type, block, chain) => { const s = segOf(type); tilesOf(cur, s).forEach(([x, y]) => used.add(key(x, y)));
    pieces.push({ type, block, chain: !!chain, x: cur.x, y: cur.y, z: cur.z - s.beginZ, d: cur.d }); cur = advance(cur, s); };
  const many = (n, t, b, ch) => { for (let i = 0; i < n; i++) put(t, b, ch); };
  const down = (h, b) => { if (h <= 0) return; put(12, b); many(Math.max(0, Math.round((h - 16) / 16)), 10, b); put(15, b); };
  blocks.forEach((node, i) => { const p = node.props, b = i + ":" + node.typeName;
    if (node.typeName === "Station") many(p.length, 2, b);
    else if (node.typeName === "Lift") { put(6, b, true); many(Math.max(0, Math.round((p.height * M - 16) / 16)), 4, b, true); put(9, b, true); }
    else if (node.typeName === "Drop") { const h = Math.min(p.height * M, cur.z);
      if (p.style === "steep" && h >= 80) { const n = Math.floor((h - 80) / 64); put(12, b); put(13, b); many(n, 11, b); put(14, b); put(15, b); } else down(h, b); }
    else if (node.typeName === "Loop") { put(6, b); put(p.side === "right" ? 41 : 40, b); put(15, b); }
    else if (node.typeName === "Turn") put(p.side === "left" ? 16 : 17, b);
    else if (node.typeName === "ReturnToStation") { down(cur.z, b); home(b); } });
  function home(b) {
    const goal = key(0, 0) + ",0", q = [{ cur, path: [] }], seen = new Set([key(cur.x, cur.y) + "," + cur.d]);
    for (let n = 0; q.length && n < 60000; n++) { const s = q.shift();
      if (key(s.cur.x, s.cur.y) + "," + s.cur.d === goal) { s.path.forEach((t) => put(t, b)); return; }
      for (const t of [0, 16, 17]) { const seg = segOf(t); if (tilesOf(s.cur, seg).some(([x, y]) => used.has(key(x, y)) || Math.abs(x) > 3200 || Math.abs(y) > 3200)) continue;
        const nx = advance(s.cur, seg), k = key(nx.x, nx.y) + "," + nx.d; if (seen.has(k)) continue; seen.add(k); q.push({ cur: nx, path: s.path.concat(t) }); } }
    throw new Error("no route back to the station"); }
  const closed = cur.x === 0 && cur.y === 0 && cur.z === 0 && cur.d === 0;
  return { pieces, closed, tiles: [...used].map((k) => k.split(",").map(Number)) };
}
