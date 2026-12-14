// Models sometimes think out loud before the program. One apostrophe in that prose ("I'll") opens a string for the
// parser and swallows the whole answer, so keep only real statements. Safe on half-finished answers.
const START = /^\s*\$?[A-Za-z_]\w*\s*=(?!=)/;
export function tidy(text) {
  const kept = []; let depth = 0, quote = null;
  for (const line of String(text).split("\n")) { if (!depth && !quote && !START.test(line)) continue; kept.push(line);
    for (let i = 0; i < line.length; i++) { const ch = line[i]; if (quote) { if (ch === "\\") i++; else if (ch === quote) quote = null; } else if (ch === '"' || ch === "'") quote = ch; else if ("([{".includes(ch)) depth++; else if (")]}".includes(ch)) depth = Math.max(0, depth - 1); } }
  return kept.join("\n"); }
