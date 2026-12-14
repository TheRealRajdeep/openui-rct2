// Everything that touches the park: site choice, paths, track, ride. Runs inside OpenRCT2.
import { compile, BlockError, label } from "./compile.js";
export const act = (n, a) => new Promise((ok, no) => context.executeAction(n, a, (r) => (r.error ? no(new Error(n + ": " + r.errorTitle + " " + r.errorMessage)) : ok(r))));
const DIR = [[-1, 0], [0, 1], [1, 0], [0, -1]], k2 = (x, y) => x + "," + y, cache = {}, segOf = (t) => (cache[t] = cache[t] || context.getTrackSegment(t));
const same = (a, b) => a && b && a.type === b.type && a.x === b.x && a.y === b.y && a.z === b.z && a.d === b.d && a.chain === b.chain;
const ask = (n, a) => new Promise((ok) => context.queryAction(n, a, ok));
// Plain colour names -> the game's own colours.
export const COLOURS = { black: 0, grey: 1, white: 2, purple: 5, blue: 6, "light blue": 7, teal: 9, green: 14, "dark green": 12, yellow: 18, gold: 19, orange: 20, brown: 23, red: 28, "dark red": 26, pink: 30 };
export class Builder {
  constructor(log) { this.log = log; this.ride = null; this.placed = []; this.tiles = {}; this.paths = null; this.laid = []; this.doors = false; this.paid = {}; }
  // The map, read once per plan: asking the game tile by tile is slow. ground: height, or -1 where nothing can stand. busy: something is in the way. path: height of a footpath.
  survey() { const W = map.size.x, H = map.size.y, ground = new Int16Array(W * H).fill(-1), busy = new Uint8Array(W * H), path = new Int16Array(W * H).fill(-1), net = [];
    for (let x = 1; x < W - 1; x++) for (let y = 1; y < H - 1; y++) { const i = x * H + y; let s = null; for (const e of map.getTile(x, y).elements) { const t = e.type; if (t === "surface") s = e; else if (t !== "small_scenery") { busy[i] = t === "wall" ? Math.max(busy[i], 1) : 2; if (t === "footpath" && !e.isQueue) { path[i] = e.baseHeight; net.push({ x, y, h: e.baseHeight, surf: e.surfaceObject, rail: e.railingsObject }); } } } if (s && s.hasOwnership && !s.waterHeight && !s.slope && x > 1 && y > 1 && x < W - 2 && y < H - 2) ground[i] = s.baseHeight; }
    return (this.land = { W, H, ground, busy, path, net }); }
  pickSite() { this.survey(); return (this.site = this.sites()[0] || null); }
  sites() { const { W, H, ground, busy, net } = this.land, found = [], near = {}; // near[h]: steps to the closest path at that height
    const reach = (h) => near[h] = near[h] || (() => { const d = new Uint8Array(W * H).fill(200); for (const p of net) if (p.h === h) d[p.x * H + p.y] = 0; for (let i = H + 1; i < W * H; i++) d[i] = Math.min(d[i], d[i - 1] + 1, d[i - H] + 1); for (let i = W * H - H - 2; i >= 0; i--) d[i] = Math.min(d[i], d[i + 1] + 1, d[i + H] + 1); return d; })();
    for (let x = 4; x < W - 4; x += 2) for (let y = 4; y < H - 4; y += 2) { const i = x * H + y, h = ground[i]; if (h < 0 || busy[i]) continue; const dist = reach(h)[i]; if (dist > 40 || dist < 6) continue; let bad = dist * 0.8;
      for (let dx = -44; dx <= 2; dx += 2) { const j = i + dx * H, out = x + dx < 2 || x + dx > W - 3; if (out || ground[j] < 0 || busy[j] || ground[j] > h) bad += 24; }
      for (let dx = -44; dx <= 8; dx += 4) for (let dy = -20; dy <= 20; dy += 4) { const j = i + dx * H + dy, out = x + dx < 2 || x + dx > W - 3 || y + dy < 2 || y + dy > H - 3; bad += out || ground[j] < 0 || ground[j] > h ? 1.6 : busy[j] ? 0.8 : 0; }
      found.push({ x: x * 32, y: y * 32, z: h * 8, bad, dist }); }
    const best = []; for (const f of found.sort((a, b) => a.bad - b.bad)) { if (best.length >= 5) break; if (best.every((q) => Math.abs(q.x - f.x) + Math.abs(q.y - f.y) >= 320)) best.push(f); } return best; }
  async createRide(name) { let ro = objectManager.getAllObjects("ride").find((r) => r.identifier === "rct2.ride.scht1"); if (!ro) ro = objectManager.load("rct2.ride.scht1"); this.ride = (await act("ridecreate", { rideType: 15, rideObject: ro.index, entranceObject: 0, colour1: 0, colour2: 0, inspectionInterval: 0 })).ride; await act("ridesetname", { ride: this.ride, name }).catch(() => {}); }
  // queue from the entrance, then normal path to the park; separate path from the exit. Planned before the track, so the track avoids it.
  planPaths() { this.tiles = {}; this.paths = null; const s = this.site, h = s.z / 8, X = s.x / 32, Y = s.y / 32, { W, H, ground, busy } = this.land, net = this.land.net.filter((p) => p.h === h), goal = new Set(net.map((p) => k2(p.x, p.y))), st = net[0], queueObj = objectManager.getAllObjects("footpath_surface").find((o) => /queue_blue/.test(o.identifier)), taken = new Set();
    for (let i = -2; i < 46; i++) for (const j of [-1, 0]) taken.add(k2(X - i, Y + j)); for (let i = 5; i < 46; i++) taken.add(k2(X - i, Y + 1)); taken.add(k2(X, Y + 1)); taken.add(k2(X - 3, Y + 1));
    const free = (x, y) => x > 1 && y > 1 && x < W - 2 && y < H - 2 && ground[x * H + y] === h && busy[x * H + y] < 2 && !taken.has(k2(x, y));
    const route = (x, y) => { const q = [[x, y, null]], seen = new Set([k2(x, y)]); for (let i = 0; i < q.length; i++) { const c = q[i]; for (const [dx, dy] of DIR) { const nx = c[0] + dx, ny = c[1] + dy, k = k2(nx, ny); if (goal.has(k)) { const r = []; for (let n = c; n; n = n[2]) r.unshift([n[0], n[1]]); return r; } if (seen.has(k) || !free(nx, ny)) continue; seen.add(k); q.push([nx, ny, c]); } } return null; };
    const queue = []; for (let i = 2; i < 10 && free(X, Y + i); i++) queue.push([X, Y + i]); if (queue.length < 3) throw new Error("no room for a queue"); const last = queue.pop(); // last tile becomes normal path
    for (const [x, y] of queue) { taken.add(k2(x, y)); taken.add(k2(x - 1, y)); taken.add(k2(x + 1, y)); }
    const a = route(last[0], last[1]); if (!a) throw new Error("no path from the queue to the park"); a.forEach(([x, y]) => { taken.add(k2(x, y)); goal.add(k2(x, y)); });
    taken.delete(k2(X - 3, Y + 2)); const b = route(X - 3, Y + 2); if (!b) throw new Error("no path from the exit to the park");
    const step = (queue) => ([x, y]) => ({ x: x * 32, y: y * 32, z: s.z, direction: 255, object: queue ? queueObj.index : st.surf, railingsObject: st.rail, slopeType: 0, slopeDirection: 0, constructFlags: queue ? 1 : 0 });
    this.paths = [...a.slice().reverse().map(step(false)), ...b.slice().reverse().map(step(false)), ...queue.slice().reverse().map(step(true))]; this.planned = new Set(this.paths.map((p) => k2(p.x / 32, p.y / 32))); }
  async buildPaths() { if (!this.paths) this.planPaths(); for (const p of this.paths) { await act("footpathplace", p); this.laid.push(p); } this.planned = null; this.tiles = {}; this.log(`PATHS ${this.laid.length} tiles`); }
  world(x, y, k = k2(x, y)) { const known = this.tiles[k]; if (known) return known; const s = this.site, tx = (x + s.x) >> 5, ty = (y + s.y) >> 5; if (tx < 1 || ty < 1 || tx > map.size.x - 2 || ty > map.size.y - 2) return (this.tiles[k] = { ok: false, h: 0, obs: [] });
    let g = null; const obs = []; for (const e of map.getTile(tx, ty).elements) { const t = e.type; if (t === "surface") g = e; else if (t === "track" || t === "entrance" ? e.ride !== this.ride : t === "footpath" || t === "large_scenery") obs.push(e.baseHeight * 8 - s.z, e.clearanceHeight * 8 - s.z); } if (this.planned && this.planned.has(k2(tx, ty))) obs.push(0, 32);
    return (this.tiles[k] = { ok: !!g && g.hasOwnership && !g.waterHeight, h: g ? g.baseHeight * 8 + (g.slope ? 16 : 0) - s.z : 0, obs }); }
  plan(blocks) { return compile(blocks, segOf, (x, y, k) => this.world(x, y, k)); }
  // Find a place where the whole design fits, paths included. Nothing in the park is touched. Throws the most useful reason when no place works.
  prepare(blocks) { let why = null; this.survey(); for (const site of this.sites()) { this.site = site; try { this.planPaths(); } catch (e) { continue; } try { return this.plan(blocks); } catch (e) { if (!(e instanceof BlockError) || e.kind === "speed") throw e; why = why || e; } } this.paths = null; throw why || Object.assign(new Error("there is no open space left in the park that a path can reach"), { kind: "space", say: "there is no open space left in the park that a path can reach" }); }
  // What the game itself would charge for the paths and every piece of track. Needs the (free, empty) ride to exist.
  async quote(plan, blocks) { let cost = 0; for (const p of this.paths || []) { const r = await ask("footpathplace", p); cost += r.cost || 0; }
    for (const p of plan.pieces) { const r = await ask("trackplace", this.piece(p)); if (r.error && !r.cost) { const node = blocks.find((n) => (n.statementId || n.typeName) === p.block) || { typeName: "Track", props: {} }; throw new BlockError("room", node, "the game refused it there: " + r.errorMessage, "Change that block or put a Turn before it", `the game would not allow ${label(node, blocks)} there (${r.errorMessage})`); } cost += r.cost || 0; } return cost; }
  // Take it all away again. The game pays back nearly everything the track cost.
  async demolish() { if (this.ride !== null) { await act("ridesetstatus", { ride: this.ride, status: 0 }).catch(() => {}); await act("ridesetstatus", { ride: this.ride, status: 0 }).catch(() => {}); await act("ridedemolish", { ride: this.ride, modifyType: 0 }).catch((e) => this.log("DEMOLISH " + e.message)); } for (const p of this.laid) await act("footpathremove", { x: p.x, y: p.y, z: p.z }).catch(() => {}); this.ride = null; this.placed = []; this.opened = false; this.laid = []; this.paths = null; this.doors = false; this.tiles = {}; }
  // Which block is the train on? Used to say where it got stuck.
  blockAt(loc) { const p = loc && this.placed.find((q) => { const a = this.args(q); return a.x === loc.x && a.y === loc.y && Math.abs(a.z - loc.z) < 9 && (loc.trackType == null || loc.trackType === q.type); }); return p ? p.block : null; }
  async paint(colours) { for (const [type, name] of [[0, colours.track], [1, colours.track], [2, colours.supports], [4, colours.train], [5, colours.train]]) if (name in COLOURS) await act("ridesetappearance", { ride: this.ride, type, value: COLOURS[name], index: 0 }).catch((e) => this.log("PAINT " + e.message)); }
  // While the old track is still standing the game refuses to price a new piece in the same spot. Supports cost 1.5625 per unit of height and tile.
  guess(p) { const k = this.paid[p.type]; return k ? Math.max(0, k.cost + (p.z - k.z) * k.tiles * 1.5625) : 700 * segOf(p.type).elements.length; }
  piece(p) { return { ...this.args(p), ride: this.ride, rideType: 15, brakeSpeed: 0, colour: 0, seatRotation: 4, trackPlaceFlags: p.chain ? 1 : 0, isFromTrackDesign: false }; }
  args(p) { const s = this.site; return { x: p.x + s.x, y: p.y + s.y, z: p.z + s.z, direction: p.d, trackType: p.type }; }
  // Dry run: is the layout possible, and can the park pay for all of it? Throws before anything in the park is touched.
  async check(blocks) { const plan = this.plan(blocks); let i = 0; while (i < this.placed.length && same(this.placed[i], plan.pieces[i])) i++; let cost = 0;
    for (const p of this.placed.slice(i)) cost -= (p.paid || 0) * (this.opened ? 0.69 : 1); // the game pays back 70% once a ride has been open to guests, all of it before that
    for (const p of plan.pieces.slice(i)) { const r = await ask("trackplace", this.piece(p)); cost += r.cost || this.guess(p); }
    return { plan, cost, change: i < this.placed.length || i < plan.pieces.length }; }
  async buildTo(blocks, each) { const plan = this.plan(blocks); let i = 0; while (i < this.placed.length && same(this.placed[i], plan.pieces[i])) i++; let removed = 0; while (this.placed.length > i) { await act("trackremove", { ...this.args(this.placed[this.placed.length - 1]), sequence: 0 }); this.placed.pop(); removed++; }
    for (const p of plan.pieces.slice(i)) { const done = await act("trackplace", this.piece(p)); p.paid = done.cost || 0; if (!this.paid[p.type]) this.paid[p.type] = { cost: p.paid, z: p.z, tiles: segOf(p.type).elements.length }; this.placed.push(p); if (each) await each(p); } return { ...plan, kept: i, removed }; }
  async addDoors() { if (this.doors) return; this.doors = true; const s = this.site; for (const [x, isExit] of [[0, false], [-96, true]]) await act("rideentranceexitplace", { x: s.x + x, y: s.y + 32, direction: 3, ride: this.ride, station: 0, isExit }); }
}
