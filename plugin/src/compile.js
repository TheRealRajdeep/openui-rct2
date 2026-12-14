// Blocks -> exact track pieces, aware of the ride itself, terrain, park edge and whether a train can really get round.
// `world(x,y)` (relative coords) -> {ok, h, obs:[[z0,z1]]}, heights relative to the station.
export const M = 16 / 1.5; // game height units per metre
const STEP = [[-32, 0], [0, 32], [32, 0], [0, -32]], key = (x, y) => ((x >> 5) + 512) * 1024 + (y >> 5) + 512, metres = (u) => Math.max(0, Math.round(u / M));
const rot = (x, y, d) => d === 0 ? [x, y] : d === 1 ? [y, -x] : d === 2 ? [-x, -y] : [-y, x];
const advance = (c, s) => { const [ex, ey] = rot(s.endX, s.endY, c.d), d = (c.d + s.endDirection) & 3; return { x: c.x + ex + STEP[d][0], y: c.y + ey + STEP[d][1], z: c.z + s.endZ - s.beginZ, d }; };
// Track piece numbers used by the game.
const FLAT = 0, STATION = 2, UP = 4, UP_START = 6, UP_END = 9, DOWN = 10, STEEP = 11, DOWN_START = 12, TO_STEEP = 13, FROM_STEEP = 14, DOWN_END = 15, TURN = { left: 16, right: 17 }, LOOP = { left: 40, right: 41 }, BANKED = { left: 22, right: 23 }, BANK = { left: 18, right: 19 }, UNBANK = { left: 20, right: 21 }, HELIX_UP = { left: 87, right: 88 }, HELIX_DOWN = { left: 89, right: 90 };
const HELIX = new Set([87, 88, 89, 90]), LOW = new Set([0, 16, 17, 18, 19, 20, 21]), LOOP_TOP = 136; // how far the top of a loop is above its entry
const clearance = (t) => LOW.has(t) ? 24 : HELIX.has(t) ? 24 : 40;

// `say` is for the player, the message itself is for the AI, `kind` says what sort of problem it is.
export class BlockError extends Error { constructor(kind, node, why, hint, say) { super(`${source(node)}: ${why}. ${hint}`); this.kind = kind; this.block = node.statementId; this.say = say; } }
export const source = (n) => `${n.statementId || n.typeName} = ${n.typeName}(${Object.values(n.props).filter((v) => v != null).map((v) => typeof v === "string" ? `"${v}"` : v).join(", ")})`;
// "the 28 m lift", "loop 2": how the player would point at it.
export function label(n, all = []) { const p = n.props, same = all.filter((q) => q.typeName === n.typeName), nth = same.length > 1 ? " " + (same.findIndex((q) => q === n || (q.statementId && q.statementId === n.statementId)) + 1) : "";
  return { Station: "the station", Lift: `the ${Math.round(p.height)} m lift`, Drop: `the ${Math.round(p.height)} m drop`, Hill: `the ${Math.round(p.height)} m hill`, Loop: nth ? "loop" + nth : "the loop", Helix: nth ? "helix" + nth : "the helix", Turn: `the ${p.side} turn`, ReturnToStation: "the way back to the station" }[n.typeName] || "the track"; }

// What may follow what on the way home. Every corner gets flat track on both sides, so it can be banked.
// 0 on the flat, 1 going down, 2 going up, 3 only just level, 4 in a left corner, 5 in a right corner -> [piece, next state, cost]
const MOVES = [[[FLAT, 0, 1], [DOWN_START, 1, 1], [TURN.left, 4, 4.5], [TURN.right, 5, 4.5], [UP_START, 2, 3]], [[DOWN, 1, 1], [DOWN_END, 3, 1]], [[UP, 2, 3], [UP_END, 3, 2]], [[FLAT, 0, 1], [DOWN_START, 1, 1], [UP_START, 2, 3]], [[FLAT, 3, 1], [TURN.left, 4, 4.5]], [[FLAT, 3, 1], [TURN.right, 5, 4.5]]];
export function compile(blocks, segOf, world) {
  let cur = { x: 0, y: 0, z: 0, d: 0 }, pieces = [], occ = new Map(), energy = 0, notes = []; const shape = {};
  const info = (t) => shape[t] = shape[t] || (() => { const s = segOf(t), lo = Math.min(s.beginZ, s.endZ) - s.beginZ, hi = Math.max(s.beginZ, s.endZ) - s.beginZ, top = t === LOOP.left || t === LOOP.right ? 160 : hi;
    return { s, hi, turned: [0, 1, 2, 3].map((d) => { const merged = new Map(); for (const e of s.elements) { const [x, y] = rot(e.x, e.y, d), a = HELIX.has(t) ? e.z - s.beginZ : lo, b = (HELIX.has(t) ? e.z - s.beginZ : top) + clearance(t); merged.set(x + "," + y + "," + a, [x, y, a, b]); } return [...merged.values()]; }), next: [0, 1, 2, 3].map((d) => advance({ x: 0, y: 0, z: 0, d }, s)) }; })(), step = (c, t) => { const n = info(t).next[c.d]; return { x: c.x + n.x, y: c.y + n.y, z: c.z + n.z, d: n.d }; };
  const reserve = (x, y, a, b) => { const k = key(x, y), o = occ.get(k); occ.set(k, o ? [...o, a, b] : [a, b]); };
  for (const hx of [0, -96]) { reserve(hx, 32, 0, 64); reserve(hx, 64, 0, 48); } // entrance and exit huts, and the path tile in front of each
  const hit = (list, a, b) => { for (let i = 0; i < list.length; i += 2) if (list[i] < b && a < list[i + 1]) return true; return false; };
  const clash = (c, t) => { for (const e of info(t).turned[c.d]) { const x = c.x + e[0], y = c.y + e[1], a = c.z + e[2], b = c.z + e[3], k = key(x, y), w = world(x, y, k);
      if (!w.ok) return "runs off the park's land"; if (w.h > a) return "runs into a hillside"; if (w.obs.length && hit(w.obs, a, b)) return "runs into a path or another ride"; const o = occ.get(k); if (o && hit(o, a, b)) return "crosses the coaster's own track"; } return null; };
  // ---- can the train get there? `energy` is the height it could still coast up to; it loses a little on every tile, more at speed. Numbers measured in the game.
  const length = (t) => t === 16 || t === 17 ? 4 : t === 40 || t === 41 ? 6 : HELIX.has(t) ? 5 : 1;
  const ride = (node, t, chain) => { if (chain) { energy = Math.max(energy, cur.z + info(t).s.endZ - info(t).s.beginZ + 3); return; } if (t === STATION) return;
    const loop = t === LOOP.left || t === LOOP.right, top = cur.z + (loop ? LOOP_TOP : info(t).s.endZ - info(t).s.beginZ), climbs = top > cur.z; energy -= length(t) * (0.8 + 0.003 * Math.max(0, energy - cur.z));
    if (climbs && energy < top + 4) { const left = metres(energy - cur.z), need = metres(top + 4 - cur.z); const name = label(node, blocks);
      throw new BlockError("speed", node, `the train arrives only fast enough to climb ${left} m, and ${loop ? "a loop is 13 m tall" : `this climbs ${need} m more`}`, "Give it more height first: a taller Lift and Drop before it, or fewer things between them. A Lift only adds speed if a Drop follows it", loop ? `the train would be too slow for ${name}. A loop is 13 m tall, and the train could only coast up ${left} m there` : `the train would be too slow to get over ${name}`); } };
  const put = (t, node, chain) => { const bad = clash(cur, t); if (bad) throw new BlockError("room", node, bad, "Shorten the straight part, or turn the other way", `${label(node, blocks)} ${bad}`);
    ride(node, t, chain); const n = info(t); for (const e of n.turned[cur.d]) reserve(cur.x + e[0], cur.y + e[1], cur.z + e[2], cur.z + e[3]);
    pieces.push({ type: t, block: node.statementId || node.typeName, chain: !!chain, x: cur.x, y: cur.y, z: cur.z - n.s.beginZ, d: cur.d }); cur = step(cur, t); };
  const many = (n, t, node, chain) => { for (let i = 0; i < n; i++) put(t, node, chain); };
  const snap = () => ({ cur, energy, n: pieces.length, m: notes.length, occ: new Map(occ) }), undo = (s) => { cur = s.cur; energy = s.energy; pieces.length = s.n; notes.length = s.m; occ = new Map(s.occ); };
  const climb = (node, h, chain, steep) => { put(UP_START, node, chain); if (steep && h >= 80) { const n = Math.floor((h - 80) / 64); put(7, node); many(n, 5, node); put(8, node); many((h - 80 - n * 64) / 16, UP, node); } else many(h / 16 - 1, UP, node, chain); put(UP_END, node, chain); };
  const fall = (node, h, steep) => { put(DOWN_START, node); if (steep && h >= 80) { const n = Math.floor((h - 80) / 64); put(TO_STEEP, node); many(n, STEEP, node); put(FROM_STEEP, node); many((h - 80 - n * 64) / 16, DOWN, node); } else many(h / 16 - 1, DOWN, node); put(DOWN_END, node); };
  const units = (m) => Math.max(16, Math.round(Number(m) * M / 16) * 16);
  const corner = (side, node) => { put(FLAT, node); put(TURN[side], node); put(FLAT, node); }; // room to bank it
  function lay(node, other) { const p = node.props, T = node.typeName, side = other ? (p.side === "left" ? "right" : "left") : p.side || "left";
    if (T === "Station") many(Math.max(4, Math.min(8, Math.round(p.length))), STATION, node);
    else if (T === "Lift") climb(node, units(p.height), true);
    else if (T === "Hill") { const h = units(p.height); climb(node, h, false, h >= 112); fall(node, h, h >= 112); } // tall hills are steep, or they would be 40 tiles long
    else if (T === "Drop") { const h = Math.min(units(p.height), Math.floor(cur.z / 16) * 16); if (h < 16) { notes.push(`${label(node, blocks)} was skipped: the track is already at the ground there`); return; } if (units(p.height) - h > 32) notes.push(`${label(node, blocks)} is only ${metres(h)} m, because the track is no higher than that there`); fall(node, h, p.style === "steep"); }
    else if (T === "Loop") { put(UP_START, node); put(LOOP[side], node); put(DOWN_END, node); }
    else if (T === "Helix") { const halves = 2 * Math.max(1, Math.min(3, Math.round(p.turns || 1))), down = cur.z >= halves * 16; put(BANK[side], node); many(halves, (down ? HELIX_DOWN : HELIX_UP)[side], node); put(UNBANK[side], node); put(FLAT, node); }
    else if (T === "Turn") corner(side, node);
    else if (T === "ReturnToStation") home(node); }
  // Lay the blocks in order. When one does not fit, try its other side, then bend the track before it; the player's blocks are never dropped.
  let worst = null, deepest = -1, tries = 0;
  const place = (i) => { if (i >= blocks.length) return true; const node = blocks[i], s = snap(), sided = node.props.side && node.typeName !== "Turn", ways = [[], [null]];
    if (i > 1 && node.typeName !== "Station") ways.push(["left"], ["right"]);
    for (const [bend] of ways) { if (bend === null && !sided) continue; if (tries++ > 1500) break;
      try { if (bend) corner(bend, node); lay(node, bend === null); if (bend && node.typeName !== "ReturnToStation") notes.push(`I added a turn before ${label(node, blocks)} to fit the land`); if (place(i + 1)) return true; }
      catch (e) { if (!(e instanceof BlockError)) throw e; if (i > deepest || (i === deepest && e.kind === "speed" && worst.kind !== "speed")) { deepest = i; worst = e; } } undo(s); if (worst && worst.kind === "speed" && deepest > i) return false; if (homes > 16) return false; }
    return false; };
  let homes = 0; compile.searched = 0;
  function home(node) { homes++; // best-first search over flat, turning and sloped pieces; it may hop over a path while the train has speed to spare
    const ceiling = cur.z + (energy - cur.z) * 0.6;
    const H = (c) => { const x = c.x / 32, y = Math.abs(c.y) / 32, across = Math.max(0, x < 1 ? 5 - y : 0); return Math.abs(x) + y + c.z / 32 + (c.d === 0 ? (y || x < 0 ? 8 + across : 0) : c.d === 2 ? 8 + across : 4); }, heap = [], push = (n) => { let i = heap.push(n) - 1; while (i && heap[(i - 1) >> 1].f > heap[i].f) { const j = (i - 1) >> 1; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } };
    const pop = () => { const r = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i, a = 2 * i + 1; if (a < heap.length && heap[a].f < heap[m].f) m = a; if (a + 1 < heap.length && heap[a + 1].f < heap[m].f) m = a + 1; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return r; };
    const seen = new Set(), start = { cur, sl: 3, g: 0, f: 0, t: 0, prev: null }; push(start); let n = 0;
    while (heap.length && n++ < 1000) { const s = pop(), c = s.cur, k = (key(c.x, c.y) * 64 + (c.z >> 3)) * 32 + c.d * 6 + s.sl; if (seen.has(k)) continue; seen.add(k);
      if (!c.x && !c.y && !c.z && !c.d && (!s.sl || s.sl === 3)) { const path = []; for (let q = s; q.prev; q = q.prev) path.unshift(q.t); path.forEach((t) => put(t, node)); compile.searched += n; return; }
      for (const [t, sl, cost] of MOVES[s.sl]) { const nx = step(c, t); if (nx.z < 0 || (sl === 2 && nx.z > ceiling) || clash(c, t)) continue; push({ cur: nx, sl, g: s.g + cost, f: s.g + cost + H(nx) * 2.5, t, prev: s }); } }
    compile.searched += n; throw new BlockError("room", node, "there is no free way back to the station", "Use fewer or smaller blocks, or one more Turn so the track ends up nearer the station", "there is no room left to bring the track back to the station"); }
  const closedLoop = blocks.length && blocks[blocks.length - 1].typeName === "ReturnToStation";
  if (!closedLoop && blocks.length) blocks = [...blocks, { typeName: "ReturnToStation", statementId: "home", props: {} }]; // the way home is never optional, so never fail for it
  if (!place(0)) throw worst || new Error("the design is empty");
  // Lean into the corners: a turn with flat track on both sides becomes a banked one. Same tiles, far less sideways force on the guests.
  for (let i = 1; i < pieces.length; i++) { const side = pieces[i].type === TURN.left ? "left" : pieces[i].type === TURN.right ? "right" : null; if (!side) continue; let j = i; while (j + 1 < pieces.length && pieces[j + 1].type === TURN[side]) j++;
    if (pieces[i - 1].type === FLAT && pieces[j + 1] && pieces[j + 1].type === FLAT) { pieces[i - 1].type = BANK[side]; for (let n = i; n <= j; n++) pieces[n].type = BANKED[side]; pieces[j + 1].type = UNBANK[side]; } i = j; }
  return { pieces, notes: [...new Set(notes)], closed: !cur.x && !cur.y && !cur.z && !cur.d };
}
