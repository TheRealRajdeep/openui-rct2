// Models sometimes write a control and forget to list it in the window. The parser reports those as orphaned; put them back.
export function adoptOrphans(text, orphaned) {
  const lost = (orphaned || []).filter((n) => new RegExp("^\\s*" + n + "\\s*=\\s*(Text|Stat|Meter|BarList|Stepper|Button)\\(", "m").test(text)); if (!lost.length) return text;
  return text.replace(/^(\s*root\s*=\s*Panel\([^\n]*\[)([^\]\n]*)(\])/m, (all, head, list, tail) => { const names = list.split(",").map((s) => s.trim()).filter(Boolean), last = names[names.length - 1], follow = last && new RegExp("^\\s*" + last + "\\s*=\\s*Button\\([^\\n]*@ToAssistant", "m").test(text); // keep the follow-up question last
    if (follow) names.splice(names.length - 1, 0, ...lost); else names.push(...lost); return head + names.join(", ") + tail; }); }
// With a single order the model sometimes forgets the opening line. The orders themselves say enough to put it back.
export function adoptRoot(code) { if (/^\s*root\s*=/m.test(code)) return code; const ids = [...code.matchAll(/^\s*(\w+)\s*=\s*Order\("([^"]*)"/gm)]; return ids.length ? `root = Orders(${JSON.stringify(ids[0][2])}, [${ids.map((m) => m[1]).join(", ")}])\n${code}` : code; }
