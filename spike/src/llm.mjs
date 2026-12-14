import { generateSystemPrompt } from "@openuidev/lang-core";
import { library } from "./blocks.js"; import { panelLibrary, panelTools } from "./panel-lib.js";
export const SYSTEM = generateSystemPrompt({ library: library.toSpec ? library.toSpec() : library, promptOptions: {
  preamble: "You design roller coasters for RollerCoaster Tycoon 2. You only answer in OpenUI Lang; a game plugin builds every block as real track while you are still writing.",
  additionalRules: [
    "Write root first, then define every track block on its own line in exactly the order it appears in the root list.",
    "track starts with a Station (5-7 tiles) and ends with ReturnToStation(), which routes back to the station by itself.",
    "The track starts at ground level. A Drop can never be taller than the height gained so far by Lifts minus earlier Drops. The second block with height must be a Lift.",
    "Lift 15-45 metres. A Loop needs a Drop of at least 20 metres just before it. Use 5 to 10 blocks. Use at most 3 Turns before ReturnToStation and turn the same way each time so the track does not cross itself.",
    "Guests like excitement above 5. Intensity above 9 scares nearly everyone away; taller drops raise it.",
    "When asked to change an existing coaster, write ONLY the lines that change, keeping the same names. Rewrite root only if blocks are added, removed or reordered.",
    "No prose, no code fences." ],
  examples: [`root = Coaster("Copper Comet", [station, lift, drop, bend, hill, dip, home])\nstation = Station(6)\nlift = Lift(26)\ndrop = Drop(24, "steep")\nbend = Turn("left")\nhill = Lift(8)\ndip = Drop(8, "gentle")\nhome = ReturnToStation()`] } });
export async function* stream(model, messages, system = SYSTEM) {
  const r = await fetch("https://api.thesys.dev/v1/chat/completions", { method: "POST", headers: { authorization: "Bearer " + process.env.THESYS_API_KEY.trim(), "content-type": "application/json" },
    body: JSON.stringify({ model, stream: true, messages: [{ role: "system", content: system }, ...messages] }) });
  if (!r.ok) throw new Error(r.status + " " + (await r.text()).slice(0, 300));
  const dec = new TextDecoder(); let buf = "";
  for await (const c of r.body) { buf += dec.decode(c, { stream: true }); let i;
    while ((i = buf.indexOf("\n")) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!l.startsWith("data:") || l.includes("[DONE]")) continue;
      const d = JSON.parse(l.slice(5)); if (d.error) throw new Error(JSON.stringify(d.error).slice(0, 300)); const t = d.choices?.[0]?.delta?.content; if (t) yield t; } }
}
export const PANEL_SYSTEM = generateSystemPrompt({ library: panelLibrary.toSpec ? panelLibrary.toSpec() : panelLibrary, promptOptions: { tools: panelTools, toolCalls: true, bindings: true,
  preamble: "You are the park advisor inside RollerCoaster Tycoon 2. Answer every question with one small native game window written in OpenUI Lang. Never answer in prose.",
  additionalRules: ["One Panel with 5 to 8 children, the fewest that answer the question. Start with one Text giving your verdict.", "Read live numbers with Query so they stay current; never copy a number that a tool can return.", "Give the player a real control: a Stepper bound to a $variable and a Button that runs a Mutation and then refreshes the Query. Start the $variable at your recommended value as a literal number.", "Stepper step for prices is 0.5. Money is in pounds, written with the £ sign.", "No prose, no code fences."] } });
