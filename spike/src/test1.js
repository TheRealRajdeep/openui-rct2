import { parseProgram } from "./blocks.js";
import { compile } from "./compile.js";
import { mergeStatements } from "@openuidev/lang-core";
import { BASE, EDIT, OTHER } from "./programs.js";
const PROGRAM = WHICH === "base" ? BASE : WHICH === "edit" ? mergeStatements(BASE, EDIT) : OTHER;
if (WHICH === "edit") console.log("MERGED\n" + PROGRAM);
const act = (n, a) => new Promise((ok, no) => context.executeAction(n, a, (r) => (r.error ? no(new Error(n + " failed: " + r.errorTitle + " / " + r.errorMessage)) : ok(r))));
async function run() {
  const res = parseProgram(PROGRAM); console.log("PARSED " + res.root.typeName + " " + JSON.stringify(res.root.props).slice(0, 200) + " errors=" + JSON.stringify(res.meta.errors || []));
  const cache = {}, segOf = (t) => (cache[t] = cache[t] || context.getTrackSegment(t));
  const plan = compile(res.root.props.track, segOf); console.log("PLAN pieces=" + plan.pieces.length + " closed=" + plan.closed);
  // pick the flattest dry spot that fits
  const xs = plan.tiles.map((t) => t[0]), ys = plan.tiles.map((t) => t[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys) - 32, y1 = Math.max(...ys) + 32;
  const surf = (x, y) => map.getTile(x / 32, y / 32).elements.find((e) => e.type === "surface"); let best = null;
  const lim = (map.size.x - 2) * 32;
  for (let ox = 32 - x0; ox + x1 < lim; ox += 96) for (let oy = 32 - y0; oy + y1 < lim; oy += 96) { let lo = 999, hi = 0, bad = 0;
    for (let x = x0; x <= x1; x += 64) for (let y = y0; y <= y1; y += 64) { const s = surf(ox + x, oy + y); if (!s) { bad = 999; break; } lo = Math.min(lo, s.baseHeight); hi = Math.max(hi, s.baseHeight + (s.slope ? 2 : 0)); if (s.waterHeight) bad++; if (map.getTile((ox + x) / 32, (oy + y) / 32).elements.length > 1) bad += 0.2; }
    const score = (hi - lo) * 3 + bad; if (!best || score < best.score) best = { score, ox, oy, hi, lo }; }
  console.log("SITE " + JSON.stringify(best) + " span=" + (x1 - x0) / 32 + "x" + (y1 - y0) / 32);
  for (const [type, param1] of [[0, 1], [1, 1], [17, 10000000]]) await act("cheatset", { type, param1, param2: 0 }).catch((e) => console.log("cheat " + type + " " + e.message)); console.log("CHEATS sandbox=" + cheats.sandboxMode + " noclear=" + cheats.disableClearanceChecks + " cash=" + park.cash);
  const base = best.hi * 8, ro = objectManager.getAllObjects("ride").find((r) => r.identifier === "rct2.ride.scht1");
  const ride = (await act("ridecreate", { rideType: 15, rideObject: ro.index, entranceObject: 0, colour1: 0, colour2: 0, inspectionInterval: 0 })).ride;
  let cost = 0; for (const p of plan.pieces) cost += (await act("trackplace", { x: p.x + best.ox, y: p.y + best.oy, z: p.z + base, direction: p.d, ride, trackType: p.type, rideType: 15, brakeSpeed: 0, colour: 0, seatRotation: 4, trackPlaceFlags: p.chain ? 1 : 0, isFromTrackDesign: false })).cost || 0;
  console.log("BUILT ride=" + ride + " pieces=" + plan.pieces.length + " cost=" + cost);
  await act("rideentranceexitplace", { x: best.ox - 64, y: best.oy + 32, direction: 3, ride, station: 0, isExit: false });
  await act("rideentranceexitplace", { x: best.ox - 96, y: best.oy + 32, direction: 3, ride, station: 0, isExit: true });
  await act("ridesetname", { ride, name: res.root.props.name }).catch((e) => console.log(e.message));
  context.subscribe("vehicle.crash", (e) => console.log("CRASH " + JSON.stringify(e)));
  await act("ridesetstatus", { ride, status: 2 }); console.log("TESTING started");
  let top = 0, n = 0; context.subscribe("interval.tick", () => { const r = map.getRide(ride); const v = r.vehicles[0] === undefined ? null : map.getEntity(r.vehicles[0]); if (v) top = Math.max(top, Math.abs(v.velocity));
    if (++n % 400 === 0) console.log("T" + n + " status=" + r.status + " E/I/N=" + [r.excitement, r.intensity, r.nausea].join("/") + (v ? " car=" + v.status + " z=" + v.z + " tl=" + v.trackLocation.x + "," + v.trackLocation.y : "") + " len=" + r.rideLength);
    if (r.excitement > 0 && !run.done) { run.done = 1; console.log("RATED " + JSON.stringify({ name: r.name, excitement: r.excitement / 100, intensity: r.intensity / 100, nausea: r.nausea / 100, maxSpeed: r.maxSpeed, rideTime: r.rideTime, length: r.rideLength, drops: r.numDrops, highestDrop: r.highestDropHeight, posG: r.maxPositiveVerticalGs, negG: r.maxNegativeVerticalGs, latG: r.maxLateralGs })); console.log("TEST1 PASS"); } });
}
registerPlugin({ name: "test1", version: "0.1", authors: ["spike"], type: "remote", licence: "MIT", targetApiVersion: 114, minApiVersion: 77, main: () => run().catch((e) => console.log("TEST1 ERROR " + e.message + "\n" + e.stack)) });
