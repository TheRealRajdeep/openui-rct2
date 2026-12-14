import { SYSTEM, stream } from "./llm.mjs"; import { parseProgram } from "./blocks.js";
console.log("prompt chars", SYSTEM.length);
for (const m of process.argv.slice(2)) { const t0 = Date.now(); let first = 0, out = "", lines = []; try {
  for await (const t of stream(m, [{ role: "user", content: "A volcano coaster with a big drop and a loop" }])) { first ||= Date.now() - t0; out += t; while (lines.length < out.split("\n").length - 1) lines.push(Date.now() - t0); }
  const p = parseProgram(out); console.log(`\n## ${m} first=${first}ms total=${Date.now() - t0}ms lineTimes=${lines.join(",")} errors=${JSON.stringify(p.meta.errors)}\n${out}`); } catch (e) { console.log(`\n## ${m} FAILED ${Date.now() - t0}ms ${e.message}`); } }
