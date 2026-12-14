// Starts the AI server and the game together, and stops the server when the game closes.
import { spawn } from "node:child_process"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { skinArgs } from "./skin.js";
const root = path.dirname(fileURLToPath(import.meta.url)), game = process.env.OPENRCT2 || "C:\\Program Files\\OpenRCT2\\openrct2.com", user = path.join(root, ".dev"), park = path.join(root, "saves", "failing-park.park");
for (const [f, why] of [[game, "OpenRCT2 was not found. Set OPENRCT2 to its full path."], [park, "The starting park is missing."], [path.join(root, ".env"), "Create .env with THESYS_API_KEY=your-key first."], [path.join(root, "dist", "openui-park.js"), "Run npm run build first."]]) if (!fs.existsSync(f)) { console.error(why + " (" + f + ")"); process.exit(1); }
fs.mkdirSync(path.join(user, "plugin"), { recursive: true }); fs.mkdirSync(path.join(user, "logs"), { recursive: true }); fs.copyFileSync(path.join(root, "dist", "openui-park.js"), path.join(user, "plugin", "openui-park.js"));
const art = path.join(root, "art", "out"); fs.mkdirSync(path.join(user, "object"), { recursive: true }); if (fs.existsSync(art)) for (const f of fs.readdirSync(art).filter((n) => n.endsWith(".parkobj"))) fs.copyFileSync(path.join(art, f), path.join(user, "object", f));
// --menu: open the welcome screen instead, with the failing park waiting in Load Game. A copy the player saved over is left alone.
const menu = process.argv.includes("--menu"); if (menu) { const save = path.join(user, "save", "Failing park.park"); fs.mkdirSync(path.dirname(save), { recursive: true }); if (!fs.existsSync(save)) fs.copyFileSync(park, save); }
const skin = skinArgs(game, path.join(user, "data"), path.join(root, "art", "out", "title.bin"));
for (const n of ["play-ai", "play-game"]) { const f = path.join(user, "logs", n + ".log"); if (fs.existsSync(f)) fs.renameSync(f, path.join(user, "logs", `${n}-${fs.statSync(f).mtime.toISOString().slice(0, 16).replace(/[:T]/g, "-")}.log`)); } // keep the logs of earlier games
const out = fs.openSync(path.join(user, "logs", "play-ai.log"), "w"), gout = fs.openSync(path.join(user, "logs", "play-game.log"), "w");
const server = spawn(process.execPath, ["--env-file=.env", "server/index.js"], { cwd: root, stdio: ["ignore", out, out] });
const g = spawn(game, [...(menu ? [] : [park]), "--no-install", "--user-data-path", user, ...skin], { cwd: root, stdio: ["ignore", gout, gout] });
console.log((menu ? "Game starting. Choose Load Game, then Failing park. " : "Game starting. ") + "Use the Park advisor bar at the bottom. Close the game to stop everything."); const stop = () => { server.kill(); process.exit(0); };
g.on("exit", stop); g.on("error", (e) => { console.error(e.message); stop(); }); server.on("exit", (c) => c && console.error("The AI server stopped. See .dev/logs/play-ai.log")); for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => { g.kill(); stop(); });
