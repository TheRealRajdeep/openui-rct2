// In-game side: receives raw OpenUI Lang as it streams, builds it, edits in place, reports ratings. No cheats.
import { mergeStatements } from "@openuidev/lang-core";
import { parseProgram } from "./blocks.js";
import { compile as compile2 } from "./compile2.js";
let tiles = {}; // terrain around the site, ignoring our own ride
const world = (x, y) => { const k = x + "," + y; if (tiles[k]) return tiles[k]; const tx = (x + site.x) / 32, ty = (y + site.y) / 32; if (tx < 1 || ty < 1 || tx > map.size.x - 2 || ty > map.size.y - 2) return (tiles[k] = { ok: false, h: 0, obs: [] });
  const els = map.getTile(tx, ty).elements, s = els.find((e) => e.type === "surface"), obs = els.filter((e) => (e.type === "track" || e.type === "entrance" ? e.ride !== ride : e.type === "footpath" || e.type === "large_scenery")).map((e) => [e.baseHeight * 8 - site.z, e.clearanceHeight * 8 - site.z]);
  return (tiles[k] = { ok: !!s && s.hasOwnership && !s.waterHeight, h: s ? s.baseHeight * 8 + (s.slope ? 16 : 0) - site.z : 0, obs }); };
const compile = (blocks) => compile2(blocks, segOf, world);
const log = (s) => console.log("[" + (Date.now() - T0) + "ms] " + s); const T0 = Date.now();
const act = (n, a) => new Promise((ok, no) => context.executeAction(n, a, (r) => (r.error ? no(new Error(n + ": " + r.errorTitle + " " + r.errorMessage)) : ok(r))));
const cache = {}, segOf = (t) => (cache[t] = cache[t] || context.getTrackSegment(t));
const same = (a, b) => a && b && a.type === b.type && a.x === b.x && a.y === b.y && a.z === b.z && a.d === b.d && a.chain === b.chain;
let sock, buf = "", text = "", program = "", mode = "new", ride = null, site = null, placed = [], chain = Promise.resolve(), failed = null, firstAt = 0, watching = false, hasDoors = false;
const send = (o) => sock.write(JSON.stringify(o) + "\n");
function pickSite() { const ok = (x, y) => { if (x < 2 || y < 2 || x > map.size.x - 3 || y > map.size.y - 3) return null; const e = map.getTile(x, y).elements, s = e.find((q) => q.type === "surface"); return s && s.hasOwnership && !s.waterHeight && !s.slope ? { h: s.baseHeight, n: e.length - 1 } : null; };
  let best = null; for (let sx = 2; sx < map.size.x - 2; sx += 2) for (let sy = 2; sy < map.size.y - 2; sy += 2) { const b = ok(sx, sy); if (!b) continue; let bad = 0, cells = 0;
    for (let x = -46; x <= 8; x += 3) for (let y = -22; y <= 22; y += 3) { cells++; const q = ok(sx + x, sy + y); bad += !q ? 1 : q.h > b.h ? 1 : q.n ? 0.5 : 0; }
    if (!best || bad < best.bad) best = { x: sx * 32, y: sy * 32, z: b.h * 8, bad, cells }; } return best; }
async function place(p) { await act("trackplace", { x: p.x + site.x, y: p.y + site.y, z: p.z + site.z, direction: p.d, ride, trackType: p.type, rideType: 15, brakeSpeed: 0, colour: 0, seatRotation: 4, trackPlaceFlags: p.chain ? 1 : 0, isFromTrackDesign: false }); placed.push(p); }
async function remove(p) { await act("trackremove", { x: p.x + site.x, y: p.y + site.y, z: p.z + site.z, direction: p.d, trackType: p.type, sequence: 0 }); }
async function ensureRide(name) { if (ride !== null) return; const ro = objectManager.getAllObjects("ride").find((r) => r.identifier === "rct2.ride.scht1"); ride = (await act("ridecreate", { rideType: 15, rideObject: ro.index, entranceObject: 0, colour1: 0, colour2: 0, inspectionInterval: 0 })).ride; await act("ridesetname", { ride, name }).catch(() => {}); }
async function buildTo(blocks, final) { if (failed) return; const plan = compile(blocks); let i = 0; while (i < placed.length && same(placed[i], plan.pieces[i])) i++;
  if (i < placed.length) { const n = placed.length - i; while (placed.length > i) { await remove(placed[placed.length - 1]); placed.pop(); } log("REMOVED " + n + " pieces, kept " + i); }
  const from = placed.length; for (const p of plan.pieces.slice(from)) { if (!firstAt) { firstAt = Date.now(); log("FIRST PIECE on the ground"); } try { await place(p); } catch (e) { throw new Error("block " + p.block + ": " + e.message); } }
  if (plan.pieces.length > from) log("placed " + (plan.pieces.length - from) + " pieces for " + [...new Set(plan.pieces.slice(from).map((p) => p.block))].join(" ")); if (final) return plan; }
const enqueue = (f) => (chain = chain.then(f).catch((e) => { failed = e.message; log("FAIL " + e.message); }));
function onDelta(t) { text += t; if (mode !== "new" || t.indexOf("\n") < 0) return; const whole = text.slice(0, text.lastIndexOf("\n") + 1), r = parseProgram(whole); if (!r.root) return; const b = (r.root.props.track || []).filter((n) => !n.partial);
  if (b.length) enqueue(async () => { await ensureRide(r.root.props.name); await buildTo(b); }); }
function onEnd() { log("STREAM ENDED"); enqueue(async () => { failed = null; const next = mode === "new" ? text : mergeStatements(program, text); program = next; const r = parseProgram(next); if (!r.root) throw new Error("program did not parse"); const errs = r.meta.errors || [];
    if (ride !== null && mode === "edit") await act("ridesetstatus", { ride, status: 0 }); await ensureRide(r.root.props.name); const plan = await buildTo(r.root.props.track, true); if (!plan || !plan.closed) throw new Error("circuit not closed"); plan.notes.forEach((n) => log("NOTE " + n));
    if (!hasDoors) { hasDoors = true; await act("rideentranceexitplace", { x: site.x - 64, y: site.y + 32, direction: 3, ride, station: 0, isExit: false }); await act("rideentranceexitplace", { x: site.x - 96, y: site.y + 32, direction: 3, ride, station: 0, isExit: true }); }
    await act("ridesetstatus", { ride, status: 2 }); log("TESTING pieces=" + placed.length + " cash=" + park.cash + " ratingNow=" + map.getRide(ride).excitement + " parseErrors=" + errs.length); watching = true; })
  .then(() => { if (failed) { watching = false; send({ t: "failed", error: failed, program }); } }); }
function main() { site = pickSite(); log("SITE " + JSON.stringify(site) + " cash=" + park.cash + " cheats sandbox=" + cheats.sandboxMode + " noclear=" + cheats.disableClearanceChecks);
  context.subscribe("vehicle.crash", () => { if (watching) { watching = false; log("CRASH"); send({ t: "crashed", program }); } });
  context.subscribe("interval.tick", () => { if (!watching) return; const r = map.getRide(ride); if (r && r.excitement > 0) { watching = false; const s = { excitement: r.excitement / 100, intensity: r.intensity / 100, nausea: r.nausea / 100, highestDrop: r.highestDropHeight, maxSpeed: r.maxSpeed, pieces: placed.length }; log("RATED " + JSON.stringify(s)); send({ t: "rated", stats: s, program }); } });
  sock = network.createSocket(); sock.on("error", (e) => log("SOCKET " + e)); sock.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
    if (m.t === "begin") { text = ""; failed = null; firstAt = 0; mode = m.mode; log("BEGIN " + m.mode); } else if (m.t === "delta") onDelta(m.text); else if (m.t === "end") onEnd(); } });
  sock.connect(PORT, "127.0.0.1", () => { log("CONNECTED"); send({ t: "hello" }); }); }
registerPlugin({ name: "test2", version: "0.1", authors: ["spike"], type: "remote", licence: "MIT", targetApiVersion: 114, minApiVersion: 77, main });
