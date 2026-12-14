// Where things can go. Reads the map once, then answers: where is "the Twin Loop exit", and what is the best free spot near it?
export const DIR = [[-1, 0], [0, 1], [1, 0], [0, -1]];
const SKIP = ["the", "a", "an", "of", "to", "next", "near", "by", "beside", "our", "my", "new", "stall", "ride", "coaster", "rollercoaster"];
const words = (s) => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w && !SKIP.includes(w));
const apart = (a, x, y) => Math.abs(a[0] - x) + Math.abs(a[1] - y);

// Which of these names did they mean? Most of the words they used have to turn up in the name.
export function match(text, list, name = (q) => q.name) {
  const w = words(text); let best = null; if (!w.length) return null;
  for (const q of list) { const n = words(name(q)); if (!n.length) continue;
    if (w.some((a) => !/^\d+$/.test(a)) && !w.some((a) => !/^\d+$/.test(a) && n.some((b) => b.startsWith(a) || (b.length > 3 && a.startsWith(b))))) continue; // "Twist 1" is not "Hat Stall 1"
    const hits = w.filter((a) => n.some((b) => b.startsWith(a) || (b.length > 3 && a.startsWith(b)))).length, score = hits / w.length + hits / n.length / 10;
    if (hits && score > 0.5 && (!best || score > best.score)) best = { q, score }; }
  return best && best.q;
}
// A ride or stall by number or by name.
export function findRide(ref) {
  const n = Number(ref); if (ref != null && ref !== "" && Number.isInteger(n)) { const r = map.getRide(n); if (r) return r; }
  const r = map.rides.find((q) => q.name.toLowerCase() === String(ref).toLowerCase()) || match(ref, map.rides);
  if (!r) throw new Error(`I could not find "${ref}" in the park`); return r;
}
// The whole map in one go. ground: height of flat land we own, or -1. busy: something stands there. green: only plants, which can be cleared. net: paths people walk on.
export function look() {
  const W = map.size.x, H = map.size.y, ground = new Int16Array(W * H).fill(-1), busy = new Uint8Array(W * H), green = new Uint8Array(W * H), net = [], at = {}, gates = [], on = new Map(), stack = new Map();
  for (let x = 1; x < W - 1; x++) for (let y = 1; y < H - 1; y++) { const i = x * H + y; let s = null;
    for (const e of map.getTile(x, y).elements) { const t = e.type; if (t === "surface") { s = e; continue; } if (t === "small_scenery") { green[i] = 1; continue; } busy[i] = 1;
      if (t === "footpath") { const p = { x, y, h: e.baseHeight, queue: e.isQueue, flat: e.slopeDirection === null, edges: e.edges, addition: e.addition, surf: e.surfaceObject, rail: e.railingsObject, slope: e.slopeDirection }; if (!e.isQueue) net.push(p); on.set(i, p); if (stack.has(i)) stack.get(i).push(p); else stack.set(i, [p]); }
      else if (t === "track") (at[e.ride] = at[e.ride] || []).push([x, y]);
      else if (t === "entrance" && e.object === 2 && e.sequence === 0) gates.push([x, y]); }
    if (s && s.hasOwnership && !s.waterHeight && !s.slope) ground[i] = s.baseHeight; }
  return { W, H, ground, busy, green, net, at, gates, on, stack /* all paths on one tile: a bridge can cross another path */, free: (x, y, h) => x > 1 && y > 1 && x < W - 2 && y < H - 2 && !busy[x * H + y] && ground[x * H + y] === h };
}
// near: a ride's name or number, "Twin Loop exit", "park entrance", or "busiest". Lower score is a better tile.
export function target(near, land) {
  const t = String(near == null ? "" : near).toLowerCase().trim(), guests = map.getAllEntities("guest").map((g) => [g.x / 32, g.y / 32]), crowd = (x, y) => { let n = 0; for (const g of guests) if (apart(g, x, y) < 9) n++; return n; };
  if (!t || /busiest|busy|crowd|anywhere|everywhere|wherever|most guests|main path|cent(re|er)|^(the )?park$/.test(t)) return { label: "on the busiest path", crowd: true, score: (x, y) => -crowd(x, y) };
  if ((/(park|main|front) ?(entrance|gate)|^(the )?(entrance|gate)$/.test(t)) && land.gates.length) { const g = land.gates.slice().sort((a, b) => crowd(b[0], b[1]) - crowd(a[0], a[1]))[0]; return { label: "by the park entrance", pts: [g], score: (x, y) => apart(g, x, y) }; }
  // "the coaster" without a name means the newest one, "the queue" the most popular ride
  const door = /\bexit\b/.test(t) ? "exit" : /\b(entrance|queue)\b/.test(t) ? "entrance" : null, left = t.replace(/\b(exit|entrance|queue|line|the|of|ride|coaster|rollercoaster|near|by)\b/g, " ").trim(), r = /^\d+$/.test(t) ? findRide(t) : left ? findRide(left) : map.rides.filter((q) => q.classification === "ride").sort((a, b) => (/coaster/.test(t) ? (b.type === 15) - (a.type === 15) || b.id - a.id : 0) || b.totalCustomers - a.totalCustomers)[0], st = r && r.stations && r.stations[0], spot = (c) => c && [c.x / 32, c.y / 32];
  if (!r) throw new Error("there is no ride yet to put it next to");
  let pts = door && st && st[door] ? [spot(st[door])] : st ? [spot(st.exit), spot(st.entrance)] : []; pts = pts.filter(Boolean); if (!pts.length) pts = land.at[r.id] || []; if (!pts.length) throw new Error(`I could not find where ${r.name} is`);
  return { label: `by ${door ? "the " + door + " of " : ""}${r.name}`, pts, score: (x, y) => { let m = 999; for (const p of pts) m = Math.min(m, apart(p, x, y)); return m; } };
}
// The best free tile right next to a path. `avoid`: things to stay `gap` tiles away from.
export function besidePath(land, goal, { avoid = [], gap = 0, reach = 25, bare = false } = {}) {
  let best = null; const seen = new Set();
  for (const p of land.net) { if (!p.flat) continue; for (let d = 0; d < 4; d++) { const x = p.x - DIR[d][0], y = p.y - DIR[d][1], i = x * land.H + y; if (seen.has(i) || !land.free(x, y, p.h) || (bare && land.green[i])) continue; seen.add(i);
    if (gap && avoid.some((a) => apart(a, x, y) < gap)) continue; const raw = goal.score(x, y); if (!goal.crowd && raw > reach) continue; const score = raw + (land.green[i] ? 0.5 : 0); if (!best || score < best.score) best = { x, y, z: p.h * 8, d, score, away: raw }; } }
  return best;
}
// Path tiles near the goal, spread out instead of in one heap.
export function spread(list, goal, count) {
  const sorted = list.map((p) => ({ p, s: goal.score(p.x, p.y) })).sort((a, b) => a.s - b.s), out = [];
  for (const gap of [4, 2, 1]) for (const { p } of sorted) { if (out.length >= count) return out; if (!out.includes(p) && out.every((q) => apart([q.x, q.y], p.x, p.y) >= gap)) out.push(p); }
  return out;
}
// Room for a whole ride: its footprint, a queue from the entrance to a path, and a separate way out.
const turn = (a, b, dir) => dir === 0 ? [a, b] : dir === 1 ? [b, -a] : dir === 2 ? [-a, -b] : [-b, a];
export function rideSpot(land, goal, shape, longest = 12) {
  const { W, H } = land, spots = [];
  for (let x = 4; x < W - 4; x++) for (let y = 4; y < H - 4; y++) { const h = land.ground[x * H + y]; if (h < 0 || land.busy[x * H + y]) continue;
    const s = goal.crowd ? 0 : goal.score(x, y); if (s > 30) continue; let close = 99; for (const p of land.net) if (p.h === h) { const d = Math.abs(p.x - x) + Math.abs(p.y - y); if (d < close) { close = d; if (d < 4) break; } }
    if (close > 10 || close < 4) continue; spots.push({ x, y, h, s: s + close * 0.3 }); }
  if (goal.crowd) for (const s of spots) s.s += goal.score(s.x, s.y); spots.sort((a, b) => a.s - b.s);
  for (const c of spots.slice(0, 400)) for (let dir = 0; dir < (shape.length === 9 ? 1 : 4); dir++) {
    const tiles = shape.map(([a, b]) => { const [p, q] = turn(a, b, dir); return [c.x + p, c.y + q]; }); if (!tiles.every(([x, y]) => land.free(x, y, c.h))) continue;
    const own = new Set(tiles.map(([x, y]) => x * H + y)), doors = [];
    for (const [x, y] of tiles) for (let d = 0; d < 4; d++) { const ex = x - DIR[d][0], ey = y - DIR[d][1]; if (!own.has(ex * H + ey) && land.free(ex, ey, c.h)) doors.push({ x: ex, y: ey, d, ox: ex - DIR[d][0], oy: ey - DIR[d][1] }); }
    // shortest walk from a door over free ground to a path, at least `least` tiles long
    const walk = (door, shut, least) => { const open = (x, y) => land.free(x, y, c.h) && !own.has(x * H + y) && !shut.has(x * H + y) && !(x === door.x && y === door.y); if (!open(door.ox, door.oy)) return null; const q = [[door.ox, door.oy, null, 1]], seen = new Set([door.ox * H + door.oy]);
      for (let n = 0; n < q.length; n++) { const [x, y, , len] = q[n]; for (const [dx, dy] of DIR) { const nx = x + dx, ny = y + dy, i = nx * H + ny, p = land.on.get(i);
        if (p) { if (p.queue || !p.flat || p.h !== c.h || len < least) continue; const r = []; for (let k = q[n]; k; k = k[2]) r.unshift([k[0], k[1]]); return r; } if (len >= longest || seen.has(i) || !open(nx, ny)) continue; seen.add(i); q.push([nx, ny, q[n], len + 1]); } } return null; };
    let plan = null;
    for (const a of doors) { const queue = walk(a, new Set(), 2); if (!queue || (plan && queue.length >= plan.queue.length)) continue; const shut = new Set([a.x * H + a.y]); for (const [x, y] of queue) { shut.add(x * H + y); for (const [dx, dy] of DIR) shut.add((x + dx) * H + y + dy); }
      for (const b of doors) { if (shut.has(b.x * H + b.y)) continue; const out = walk(b, shut, 1); if (out && (!plan || queue.length + out.length < plan.queue.length + plan.out.length)) plan = { queue, out, way: a, exit: b }; } if (plan && plan.queue.length + plan.out.length < 7) break; }
    if (plan) return { ...c, z: c.h * 8, dir, ...plan }; }
  return null;
}
