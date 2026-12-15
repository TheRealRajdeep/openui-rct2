// Claude as a paid backup: cached instructions, low effort, and a daily spending limit kept in .dev/claude-usage.json.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import Anthropic from "@anthropic-ai/sdk";
// dollars per million tokens: input, output, cache read, cache write (5 minutes)
const PRICE = { "claude-haiku-5-5": [0.1, 0.5, 0.01, 0.125], "claude-sonnet-5-5": [2, 10, 0.1, 2.5], "claude-opus-5-5": [4, 20, 0.2, 5] };
const LEDGER = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", ".dev", "claude-usage.json"), today = () => new Date().toISOString().slice(0, 10);
export const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5", LIMIT = Number(process.env.CLAUDE_DAILY_LIMIT || 0.5), hasClaude = !!(process.env.ANTHROPIC_API_KEY || "").trim();
const price = PRICE[MODEL] || PRICE["claude-opus-5-5"]; let client = null;
const read = () => { try { const l = JSON.parse(fs.readFileSync(LEDGER, "utf8")); return l.day === today() ? l : { ...l, day: today(), spent: 0, calls: 0 }; } catch { return { day: today(), spent: 0, calls: 0, total: 0 }; } };
const say = (text) => Object.assign(new Error(text), { say: text });
// think: let the model reason first. Several seconds slower, but it stops adding things nobody asked for.
export async function* claude(system, messages, log, think = process.env.CLAUDE_THINKING === "on") {
  const before = read(); if (before.spent >= LIMIT) throw say(`Today's Claude limit of $${LIMIT.toFixed(2)} is reached.`);
  client ||= new Anthropic({ maxRetries: 1, timeout: 60_000 });
  // The instructions never change, so they are cached; the live park numbers sit in the last message, after the cached part.
  const body = { model: MODEL, max_tokens: 4000, output_config: { effort: "low" }, system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }], messages };
  if (MODEL.startsWith("claude-haiku") && !think) body.thinking = { type: "disabled" }; // answers are short and rule-bound: start sooner, spend less
  try {
    const haiku = MODEL.startsWith("claude-haiku"); // Haiku has no server-side refusal fallback
    const stream = haiku ? client.messages.stream(body) : client.beta.messages.stream({ ...body, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" });
    for await (const e of stream) if (e.type === "content_block_delta" && e.delta.type === "text_delta") yield e.delta.text;
    const done = await stream.finalMessage(), u = done.usage, cost = ((u.input_tokens || 0) * price[0] + (u.output_tokens || 0) * price[1] + (u.cache_read_input_tokens || 0) * price[2] + (u.cache_creation_input_tokens || 0) * price[3]) / 1e6, l = read();
    l.spent += cost; l.calls += 1; l.total = (l.total || 0) + cost; fs.mkdirSync(path.dirname(LEDGER), { recursive: true }); fs.writeFileSync(LEDGER, JSON.stringify(l, null, 2));
    log(`CLAUDE ${MODEL} new=${u.input_tokens} cached=${u.cache_read_input_tokens || 0} written=${u.cache_creation_input_tokens || 0} out=${u.output_tokens} cost=$${cost.toFixed(5)} today=$${l.spent.toFixed(4)} of $${LIMIT.toFixed(2)}`);
    if (done.stop_reason === "refusal") throw say("Claude declined that request. Try wording it differently."); if (done.stop_reason === "max_tokens") throw say("That answer was too long. Ask for something smaller.");
  } catch (e) {
    if (e.say) throw e; if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw say("The Claude key was not accepted. Check .env."); if (e instanceof Anthropic.RateLimitError) throw say("Claude is busy. Wait a minute and try again.");
    if (e instanceof Anthropic.BadRequestError && /credit balance/i.test(e.message)) throw say("The Claude account is out of credits."); if (e instanceof Anthropic.APIConnectionError) throw say("No internet connection to the AI."); throw e; } }
