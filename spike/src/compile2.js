// Blocks -> exact track pieces, aware of the ride itself, terrain and park edge. `world(x,y)` (relative coords) -> {ok, h, obs:[[z0,z1]]}, heights relative to station.
const rot = (x, y, d) => d === 0 ? [x, y] : d === 1 ? [y, -x] : d === 2 ? [-x, -y] : [-y, x];
const STEP = [[-32, 0], [0, 32], [32, 0], [0, -32]], M = 16 / 1.5, CLEAR = 40, key = (x, y) => x + "," + y;
const advance = (c, s) => { const [ex, ey] = rot(s.endX, s.endY, c.d), d = (c.d + s.endDirection) & 3; return { x: c.x + ex + STEP[d][0], y: c.y + ey + STEP[d][1], z: c.z + s.endZ - s.beginZ, d }; };
export class BlockError extends Error {}
export function compile(blocks, segOf, world) {
  let cur = { x: 0, y: 0, z: 0, d: 0 }, pieces = [], occ = new Map(); const notes = [], shape = {};
  const info = (t) => shape[t] = shape[t] || (() => { const s = segOf(t), lo = Math.min(s.beginZ, s.endZ) - s.beginZ, hi = Math.max(s.beginZ, s.endZ) - s.beginZ; return { s, tiles: s.elements.map((e) => [e.x, e.y]), lo, hi: t === 40 || t === 41 ? 160 : hi }; })();
  const reserve = (x, y, a, b) => { const k = key(x, y); if (!occ.has(k)) occ.set(k, []); occ.get(k).push([a, b]); };
  for (const hx of [0, -96]) { reserve(hx, 32, 0, 64); reserve(hx, 64, 0, 48); } // entrance and exit huts, and the path tile in front of each
  const why = (c, t) => { const n = info(t); for (const [ex, ey] of n.tiles) { const [rx, ry] = rot(ex, ey, c.d), x = c.x + rx, y = c.y + ry, a = c.z + n.lo, b = c.z + n.hi + CLEAR, w = world(x, y);
      if (!w.ok) return "runs off the park's land"; if (w.h > a) return "hits a hill"; if (w.obs.some(([p, q]) => p < b && a < q)) return "hits a path or another ride"; const o = occ.get(key(x, y)); if (o && o.some(([p, q]) => p < b && a < q)) return "crosses the coaster's own track"; } return null; };
  const put = (t, block, ch) => { const n = info(t), bad = why(cur, t); if (bad) throw new BlockError(`${block} ${bad}`); n.tiles.forEach(([ex, ey]) => { const [rx, ry] = rot(ex, ey, cur.d); reserve(cur.x + rx, cur.y + ry, cur.z + n.lo, cur.z + n.hi + CLEAR); });
    pieces.push({ type: t, block, chain: !!ch, x: cur.x, y: cur.y, z: cur.z - n.s.beginZ, d: cur.d }); cur = advance(cur, n.s); };
  const many = (n, t, b, ch) => { for (let i = 0; i < n; i++) put(t, b, ch); };
  const snap = () => ({ cur, n: pieces.length, occ: new Map([...occ].map(([k, v]) => [k, v.slice()])) }), undo = (s) => { cur = s.cur; pieces.length = s.n; occ = s.occ; };
  blocks.forEach((node) => { const p = node.props, b = `${node.statementId || node.typeName} = ${node.typeName}(${Object.values(p).filter((v) => v != null).join(", ")})`, T = node.typeName;
    if (T === "Station") many(Math.max(4, Math.min(8, Math.round(p.length))), 2, b);
    else if (T === "Lift") { put(6, b, true); many(Math.max(0, Math.round((p.height * M - 16) / 16)), 4, b, true); put(9, b, true); }
    else if (T === "Drop") { const h = Math.min(p.height * M, cur.z); if (h < 16) { notes.push(b + " skipped, already at ground level"); return; }
      if (p.style === "steep" && h >= 80) { put(12, b); put(13, b); many(Math.floor((h - 80) / 64), 11, b); put(14, b); put(15, b); } else { put(12, b); many(Math.max(0, Math.floor((h - 16) / 16)), 10, b); put(15, b); } }
    else if (T === "Loop" || T === "Turn") { const L = p.side === "left", order = L ? [1, 0] : [0, 1], s = snap(); let err; // try the asked side, then the other
      for (const left of order) { try { if (T === "Loop") { put(6, b); put(left ? 40 : 41, b); put(15, b); } else put(left ? 16 : 17, b); if ((left === 1) !== L && p.side) notes.push(b + " flipped to fit"); err = null; break; } catch (e) { if (!(e instanceof BlockError)) throw e; err = err || e; undo(s); } } if (err) throw err; }
    else if (T === "ReturnToStation") home(b); });
  function home(b) { // best-first search over flat, sloped-down and turning pieces
    const H = (c) => Math.abs(c.x) / 32 + Math.abs(c.y) / 32 + c.z / 32 + (c.d ? 2 : 0), heap = [], push = (n) => { let i = heap.push(n) - 1; while (i && heap[(i - 1) >> 1].f > heap[i].f) { const j = (i - 1) >> 1; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } };
    const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i, a = 2 * i + 1; if (a < heap.length && heap[a].f < heap[m].f) m = a; if (a + 1 < heap.length && heap[a + 1].f < heap[m].f) m = a + 1; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return r; };
    const seen = new Set(), start = { cur, sl: 0, g: 0, f: 0, t: 0, prev: null }; push(start); let n = 0;
    while (heap.length && n++ < 40000) { const s = pop(), c = s.cur, k = c.x + "," + c.y + "," + c.z + "," + c.d + "," + s.sl; if (seen.has(k)) continue; seen.add(k);
      if (!c.x && !c.y && !c.z && !c.d && !s.sl) { const path = []; for (let q = s; q.prev; q = q.prev) path.unshift(q.t); path.forEach((t) => put(t, b)); return; }
      for (const [t, sl, cost] of s.sl ? [[10, 1, 1], [15, 0, 1]] : [[0, 0, 1], [12, 1, 1], [16, 0, 4.5], [17, 0, 4.5]]) { const nx = advance(c, info(t).s); if (nx.z < 0 || why(c, t)) continue; push({ cur: nx, sl, g: s.g + cost, f: s.g + cost + H(nx) * 1.2, t, prev: s }); } }
    throw new BlockError(b + " found no free route back to the station; leave more open space or use fewer turns"); }
  return { pieces, notes, closed: !cur.x && !cur.y && !cur.z && !cur.d };
}
