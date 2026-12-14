// Dev only: DRIVE='[["say","..."],["wait",20],["press","Hire"],["texts"]]' plays a script against the running game.
export function drive(send, steps) { let i = 0; const next = () => { const s = steps[i++]; if (!s) return; if (s[0] === "wait") return setTimeout(next, s[1] * 1000); send({ t: s[0], text: s[1], label: s[1], n: s[1], args: s[2] }); setTimeout(next, 800); }; setTimeout(next, 3500); }
