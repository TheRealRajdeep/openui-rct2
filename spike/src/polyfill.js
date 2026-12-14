// the plugin engine has timers on `context` instead of globals
const g = globalThis;
g.setTimeout ||= (f, ms, ...a) => context.setTimeout(() => f(...a), ms || 0); g.setInterval ||= (f, ms, ...a) => context.setInterval(() => f(...a), ms || 0);
g.clearTimeout ||= (h) => h != null && context.clearTimeout(h); g.clearInterval ||= (h) => h != null && context.clearInterval(h);
g.queueMicrotask ||= (f) => Promise.resolve().then(f);
g.AbortController ||= class { constructor() { this.signal = { aborted: false, addEventListener() {}, removeEventListener() {} }; } abort() { this.signal.aborted = true; } };
