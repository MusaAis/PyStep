"use strict";
// The bridge to the Python worker, with a scripted fake worker: a failed start does not leave the page stuck.
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");
const source = fs.readFileSync(path.join(__dirname, "..", "..", "frontend/pyrun.js"), "utf8");

// Each page gets its own fake workers. A worker whose plan is "fail" cannot download Python.
function page(connection) {
  const w = new JSDOM("<!DOCTYPE html><p>x</p>", { runScripts: "outside-only", url: "http://localhost/" }).window;
  const env = { made: [], plan: [] };
  w.Worker = class {
    constructor() {
      this.plan = env.plan.shift() || "work"; env.made.push(this);
      setTimeout(() => {
        this.say({ t: "status", text: "Downloading Python" });
        this.say(this.plan === "fail" ? { t: "fatal", text: "network down" } : { t: "ready" });
      }, 5);
    }
    say(m) { if (!this.dead && this.onmessage) this.onmessage({ data: m }); }
    postMessage(m) {
      if (this.plan === "fail") return;
      setTimeout(() => { this.say({ t: "start", id: m.id }); this.say({ t: "result", id: m.id, r: { error: null, needs_input: false } }); }, 5);
    }
    terminate() { this.dead = true; }
  };
  if (connection) Object.defineProperty(w.navigator, "connection", { value: connection });
  w.eval(source);
  return { w, env };
}

let n = 0;
const check = (cond, name) => { if (!cond) { console.error("FAIL " + name); process.exit(1); } n++; console.log("ok   " + name); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  // a run whose start fails, then a run that works
  let { w, env } = page();
  env.plan = ["fail", "work"];
  const statuses = [];
  const failed = await w.PyRun.run("print(1)", [], null, (t) => statuses.push(t));
  check(!!failed.fatal, "a failed start is reported to the learner");
  check(statuses.includes("Downloading Python"), "progress messages reach the page");
  const again = await w.PyRun.run("print(1)", [], null, () => {});
  check(again.error === null && env.made.length === 2, "the next run starts a fresh worker and works");

  // warm-up that fails while nobody is waiting must not leave a dead worker behind
  ({ w, env } = page());
  env.plan = ["fail", "work"];
  w.PyRun.warm(); w.PyRun.warm();
  check(env.made.length === 1, "warm-up starts only one worker");
  await sleep(30);
  const afterWarm = await w.PyRun.run("print(1)");
  check(afterWarm.error === null && env.made.length === 2, "a run after a failed warm-up starts again and works");

  // a learner who saves data, or has a very slow connection, is not made to download in the background
  for (const conn of [{ saveData: true }, { effectiveType: "2g" }, { effectiveType: "slow-2g" }]) {
    ({ w, env } = page(conn));
    w.PyRun.warm();
    check(env.made.length === 0, "no background download on " + JSON.stringify(conn));
  }
  ({ w, env } = page({ effectiveType: "4g" }));
  w.PyRun.warm();
  check(env.made.length === 1, "background download starts on a normal connection");

  console.log(n + " checks passed");
  process.exit(0);
})();
