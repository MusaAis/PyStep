"use strict";
// Runs frontend/sw.js with a fake cache and network to check what it saves and what it serves offline.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const code = fs.readFileSync(path.join(__dirname, "..", "..", "frontend/sw.js"), "utf8");
const listeners = {};
const store = {};   // cache name -> Map(url -> Response)
let online = true, hits = [];
const wait = [];
const key = (req) => (typeof req === "string" ? req : req.url);
const caches = {
  open: async (name) => { store[name] = store[name] || new Map(); return { addAll: async (urls) => urls.forEach((u) => store[name].set("https://pystep.test" + u, new Response("shell " + u))), put: async (req, res) => { store[name].set(key(req), res); } }; },
  keys: async () => Object.keys(store),
  delete: async (name) => delete store[name],
  match: async (req) => { for (const m of Object.values(store)) if (m.has(key(req))) return m.get(key(req)).clone(); return undefined; },
};
const context = {
  self: { location: { origin: "https://pystep.test" }, addEventListener: (t, f) => { listeners[t] = f; }, skipWaiting: () => {}, clients: { claim: async () => {} } },
  caches, URL, Response,
  fetch: async (req) => { hits.push(key(req)); if (!online) throw new TypeError("offline"); return new Response("fresh " + key(req)); },
};
vm.createContext(context);
vm.runInContext(code, context);

let n = 0;
const check = (cond, name) => { if (!cond) { console.error("FAIL " + name); process.exit(1); } n++; console.log("ok   " + name); };
const ask = async (url, method = "GET") => {
  let answer;
  listeners.fetch({ request: { url, method }, respondWith: (p) => { answer = p; } });
  return answer ? await answer : null;
};
const flush = () => new Promise((r) => setTimeout(r, 5));

(async () => {
  let installing;
  listeners.install({ waitUntil: (p) => { installing = p; } });
  await installing;
  check(store["pystep-2"] && store["pystep-2"].has("https://pystep.test/app.js") && store["pystep-2"].has("https://pystep.test/runner.py") && store["pystep-2"].has("https://pystep.test/highlight.js"), "install saves the page files");

  check((await ask("https://pystep.test/api/lessons")).ok, "the lessons come from the network when online");
  await flush();
  online = false;
  check((await (await ask("https://pystep.test/api/lessons")).text()) === "fresh https://pystep.test/api/lessons", "the lessons still open offline");
  check((await (await ask("https://pystep.test/app.js")).text()) === "shell /app.js", "page files open offline");
  online = true;

  const py = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.asm.wasm";
  hits = []; await ask(py); await flush();
  await ask(py);
  check(hits.length === 1, "Python files are downloaded once and then reused");
  online = false;
  check((await ask(py)).ok, "Python still starts offline");
  online = true;

  check((await ask("https://example.com/track.js")) === null, "requests to other sites are left alone");
  check((await ask("https://cdn.jsdelivr.net/npm/other")) === null, "only Python files are saved from the CDN");
  check((await ask("https://pystep.test/api/lessons", "POST")) === null, "only GET requests are handled");

  store["pystep-0"] = new Map();
  let activating;
  listeners.activate({ waitUntil: (p) => { activating = p; } });
  await activating;
  check(!store["pystep-0"] && !!store["pystep-2"], "activate removes old saved files");
  console.log(n + " checks passed");
})();
