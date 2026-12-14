// Our own art in the game: custom park objects (art/out/*.parkobj), the billboard, and the pictures in our windows. Everything still works if the files are missing.
import { ART } from "./art.js"; import { act } from "./builder.js";
const RIDES = ["openui.ride.ask_kiosk", "openui.ride.token_donuts", "openui.ride.cache_flush"], BILLBOARD = "openui.scenery_large.burn_sign", OBJECTS = [...RIDES, "openui.scenery_large.park_sign", BILLBOARD];
export const TOILETS = "openui.ride.cache_flush";
// Makes the objects available in the current park, and the stalls buildable without research.
export function loadObjects(log) { const have = OBJECTS.filter((id) => objectManager.getInstalledObject(id)), got = have.map((id) => objectManager.load(id)).filter(Boolean); const items = park.research.inventedItems;
  for (const o of got) if (RIDES.includes(o.identifier) && !items.some((i) => i.type === "ride" && i.object === o.index)) items.push({ type: "ride", category: "shop", rideType: o.rideType[0], object: o.index }); park.research.inventedItems = items; log("ART " + got.length + " of " + OBJECTS.length + " objects loaded"); }

// Puts one billboard on free, flat land near the park entrance guests use most, facing the camera. Free of charge, and only if the park has none yet.
export async function placeBillboard(log) { const sign = objectManager.getAllObjects("large_scenery").find((o) => o.identifier === BILLBOARD); if (!sign) return; const gates = [], paths = [], N = 4, STEP = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  for (let x = 1; x < map.size.x - 1; x++) for (let y = 1; y < map.size.y - 1; y++) for (const e of map.getTile(x, y).elements) { if (e.type === "large_scenery" && e.object === sign.index) return; if (e.type === "entrance" && e.object === 2 && e.sequence === 0) gates.push([x, y]); if (e.type === "footpath") paths.push([x, y]); }
  const guests = map.getAllEntities("guest"), near = (a, x, y) => a.reduce((m, p) => Math.min(m, Math.abs(p[0] - x) + Math.abs(p[1] - y)), 999), busy = ([x, y]) => guests.filter((g) => Math.abs(g.x / 32 - x) + Math.abs(g.y / 32 - y) < 14).length; gates.sort((a, b) => busy(b) - busy(a));
  const flat = (x, y, h) => { if (x < 2 || y < 2 || x > map.size.x - 3 || y > map.size.y - 3) return null; const e = map.getTile(x, y).elements, s = e[0]; return e.length === 1 && s.type === "surface" && s.hasOwnership && !s.slope && !s.waterHeight && (h === null || s.baseHeight === h) ? s.baseHeight : null; };
  const turn = typeof ui === "undefined" ? 0 : ui.mainViewport.rotation, facing = [1, 2].map((d) => (d - turn + 4) % 4);
  // Where a tile sits on screen, in tiles across and down, and whether a billboard on tile a would cover something on tile p.
  const at = (x, y) => [[y - x, (x + y) / 2], [-x - y, (y - x) / 2], [x - y, -(x + y) / 2], [x + y, (x - y) / 2]][turn], covers = (a, p, reach) => { const [ax, ay] = at(a[0], a[1]), [px, py] = at(p[0], p[1]); return Math.abs(ax - px) < reach && ay > py && ay - py < 3.2; };
  for (const [gx, gy] of gates) { const around = paths.filter((p) => Math.abs(p[0] - gx) + Math.abs(p[1] - gy) < 24); let best = null; for (let x = gx - 12; x <= gx + 12; x++) for (let y = gy - 12; y <= gy + 12; y++) for (const d of facing) { let h = null, ok = true, gap = 999; for (let i = 0; i < N && ok; i++) { const tx = x + STEP[d][0] * i, ty = y + STEP[d][1] * i; h = flat(tx, ty, h); ok = h !== null; gap = Math.min(gap, near(paths, tx, ty)); } if (!ok || gap < 2) continue; const tiles = [0, 1, 2, 3].map((i) => [x + STEP[d][0] * i, y + STEP[d][1] * i]), hidden = around.filter((p) => tiles.some((t) => covers(t, p, 1.5))).length + (tiles.some((t) => covers(t, [gx, gy], 3)) ? 20 : 0);
      const score = hidden * 2 + gap * 2 + Math.abs(x + STEP[d][0] * 1.5 - gx) + Math.abs(y + STEP[d][1] * 1.5 - gy); if (!best || score < best.score) best = { x, y, z: h * 8, d, score }; }
    if (best) { await act("largesceneryplace", { x: best.x * 32, y: best.y * 32, z: best.z, direction: best.d, object: sign.index, primaryColour: 0, secondaryColour: 0, tertiaryColour: 0, flags: 32 /* no charge */ }); log("BILLBOARD at " + best.x + "," + best.y); return { x: (best.x + STEP[best.d][0] * 1.5) * 32, y: (best.y + STEP[best.d][1] * 1.5) * 32, z: best.z }; } } }

// ---- pictures inside windows
const loaded = {}; // group of pictures -> number of its first image in the game
function image(group, i) { if (!(group in loaded)) { const r = ui.imageManager.allocate(ART[group].length); loaded[group] = r ? r.start : -1; if (r) ART[group].forEach((data, k) => ui.imageManager.setPixelData(r.start + k, { type: "png", palette: "keep", data })); } return loaded[group] < 0 ? -1 : loaded[group] + i; }
function picture(name, x, y, width, height, group, pick, more) { return { type: "custom", name, x, y, width, height, onDraw: (g) => { const n = image(group, pick()); if (n >= 0) g.image(n, 0, 0); if (more) more(g); } }; }
const repaint = (w, name) => { const a = w && w.findWidget(name); if (a) { a.isVisible = false; a.isVisible = true; } };

// Shiro, the face of the Park advisor bar.
const LOOK = { happy: 0, blink: 1, right: 2, left: 3, excited: 4, worried: 5 }; let tick = 0, mood = null, isBusy = () => false;
// Shows a face until the next call, or for ms milliseconds. Thinking always wins while the advisor is busy.
export function showFace(name, ms) { mood = name === "happy" ? null : { name, until: ms ? Date.now() + ms : Infinity }; }
function look() { if (isBusy()) return tick % 24 < 12 ? "right" : "left"; if (mood && Date.now() < mood.until) return mood.name; if (ui.getWindow("openui-alert")) return "worried"; return tick % 50 < 2 ? "blink" : "happy"; }
export function markWidget(x, y) { return picture("mark", x, y, 60, 46, "faces", () => LOOK[look()]); }
export function animateMark(classification, busy) { isBusy = busy; let last = ""; context.setInterval(() => { tick++; const now = look(); if (now === last) return; last = now; repaint(ui.getWindow(classification), "mark"); }, 80); }

// An icon for the left end of a button: 28 x 26, and it does the same as the button when clicked.
const BUTTONS = ["problems", "inspect", "design", "ask"];
export function iconButton(name, x, y, tooltip, onClick) { return { type: "button", name: name + "-icon", x, y, width: 28, height: 26, border: true, image: image("buttons", BUTTONS.indexOf(name)), tooltip, onClick }; }
// What guests complain about, 48 x 46, in the order of the sheet. The names come from get_complaints.
const GUESTS = ["Litter everywhere", "Disgusting paths", "Can't find a toilet", "Hungry", "Thirsty", "Bad value", "Queues too long", "Vandalism", "Rides too intense", "Want bigger thrills", "Too crowded", "Nothing to ride"];
export function guestIcon(x, y, label) { const i = GUESTS.indexOf(label === "Rides cost too much" ? "Bad value" : label); return i < 0 ? null : picture("icon", x, y, 48, 46, "guests", () => i); }
// The strip along the top of an answer window, 298 x 55 including the paws hanging over its edge. say() is what Shiro says in it.
export const HEADER = 50;
export function headerWidget(say) { return picture("header", 1, 14, 298, 55, "header", () => 0, (g) => g.text("{WHITE}" + say(), 80, 20)); }

// The card that follows a coaster from first piece to opening day. Closing it keeps it closed until the next job.
const CARD = "openui-card", POSE = { building: 0, done: 1, wrong: 2, asleep: 3 }; let pose = "building", cards = 0, dismissed = false;
export function newCard() { dismissed = false; }
export function showCard(title, lines, next, ms) { if (dismissed) return; const id = ++cards; pose = next; let w = ui.getWindow(CARD); const row = (i) => "{WHITE}" + (lines[i] || "");
  if (!w) w = ui.openWindow({ classification: CARD, title, width: 300, height: 102, x: 12, y: 136, colours: [0, 6, 6], onClose: () => { dismissed = true; }, widgets: [picture("pose", 6, 17, 84, 82, "poses", () => POSE[pose]), ...[0, 1, 2, 3, 4].map((i) => ({ type: "label", name: "line" + i, x: 98, y: 28 + i * 12, width: 196, height: 12, text: row(i) }))] });
  else { w.title = title; for (let i = 0; i < 5; i++) w.findWidget("line" + i).text = row(i); repaint(w, "pose"); }
  if (ms) context.setTimeout(() => { const now = ui.getWindow(CARD); if (id === cards && now) now.close(); }, ms); }
