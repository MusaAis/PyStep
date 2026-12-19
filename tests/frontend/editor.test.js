"use strict";
// Plays the real frontend in a simulated browser. The fake Worker below runs the real frontend/runner.py
// with python3, so the editor, the input() prompt, error messages, the answer checker and the time limit
// are all tested end to end (the browser itself runs the same runner.py inside Pyodide).
const { JSDOM } = require("jsdom");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..", "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const practice = JSON.parse(read("backend/app/practice.json"));
const bugs = JSON.parse(read("backend/app/bugs.json"));
const lessons = JSON.parse(read("backend/app/lessons.json")).map((l) => Object.assign(l, { practice: practice[l.id] }));
const html = read("frontend/index.html").replace(/<script src[^>]*><\/script>/g, "").replace(/<link rel="stylesheet"[^>]*>/, "");
const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://localhost/" });
const w = dom.window, d = w.document;

const BRIDGE = `
import sys, json, importlib.util
spec = importlib.util.spec_from_file_location("r", ${JSON.stringify(path.join(root, "frontend/runner.py"))})
r = importlib.util.module_from_spec(spec); spec.loader.exec_module(r)
def put(s): sys.__stdout__.write(json.dumps({"out": s}) + "\\n"); sys.__stdout__.flush()
sys.__stdout__.write(json.dumps({"result": json.loads(r.handle(sys.argv[1], put))}) + "\\n")
`;
class FakeWorker {
  constructor() { this.child = null; }
  postMessage(m) {
    const say = (x) => this.onmessage && this.onmessage({ data: x });
    say({ t: "start", id: m.id });
    this.child = spawn("python3", ["-c", BRIDGE, JSON.stringify(m.req)]);
    let buf = "";
    this.child.stdout.on("data", (chunk) => {
      buf += chunk;
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const msg = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
        if (msg.out != null) say({ t: "out", id: m.id, s: msg.out }); else say({ t: "result", id: m.id, r: msg.result });
      }
    });
  }
  terminate() { if (this.child) this.child.kill("SIGKILL"); this.terminated = true; }
}
w.Worker = FakeWorker;
w.fetch = (u) => Promise.resolve({ ok: true, json: () => Promise.resolve(/bugs/.test(u) ? JSON.parse(fs.readFileSync(path.join(root, "backend/app/bugs.json"), "utf8")) : lessons) });
w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {}; w.confirm = () => true;
w.eval(read("frontend/pyrun.js"));
w.eval(read("frontend/highlight.js"));
w.eval(read("frontend/app.js"));

let n = 0;
const check = (cond, name) => { if (!cond) { console.error("FAIL " + name); process.exit(1); } n++; console.log("ok   " + name); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, name, ms = 10000) {
  for (let t = 0; t < ms; t += 25) { if (fn()) return check(true, name); await sleep(25); }
  check(false, name + " (timed out)");
}
const editors = () => [...d.querySelectorAll(".ed")];
const btn = (ed, label) => [...ed.querySelectorAll("button")].find((b) => b.textContent.includes(label));
const typeCode = (ed, code) => { const ta = ed.querySelector("textarea"); ta.value = code; ta.dispatchEvent(new w.Event("input")); };
const openLesson = (i) => d.querySelectorAll(".tile")[i].click();

(async () => {
  await sleep(50);
  check(d.querySelector(".top h1") && /Playground/.test(d.body.textContent), "home has a Playground button");

  // lesson 2: run the example, then solve the Your turn task
  openLesson(1);
  let [example, turn] = editors();
  check(editors().length === 2, "a lesson has an example editor and a Your turn editor");
  check(example.querySelector("textarea").value === lessons[1].code, "example editor starts with the lesson code");
  check(turn.querySelector("textarea").value === practice.variables.starter, "Your turn starts with the starter code");
  check(!!turn.querySelector(".keys") && !example.querySelector(".keys"), "quick keys appear only in the Your turn editor");
  const shade = (ed) => ed.querySelector(".hl");
  check(!!shade(example) && shade(example).textContent === lessons[1].code + "\n ", "the code is colored behind the editor");
  check(!!shade(example).querySelector(".tk-str") && !!shade(example).querySelector(".tk-fn"), "strings and functions have their own colors");
  typeCode(example, "print(1)");
  check(shade(example).textContent === "print(1)\n ", "the colors follow what the learner types");
  typeCode(example, lessons[1].code);
  btn(example, "Run").click();
  await until(() => /Sam\n10/.test(example.querySelector(".tout").textContent), "Run shows what the program printed");
  await until(() => /finished/.test(example.querySelector(".fb2").textContent), "Run says the program finished");

  btn(turn, "Check").click();
  await until(() => /Not yet/.test(turn.querySelector(".fb2").textContent), "an unfinished task is not accepted");
  check(/pet/.test(turn.querySelector(".fb2").textContent), "the checker explains what is missing");
  typeCode(turn, practice.variables.solution);
  btn(turn, "Check").click();
  await until(() => /Correct/.test(turn.querySelector(".fb2").textContent), "the right answer is accepted");
  check(JSON.parse(w.localStorage.getItem("pystep")).coded.variables === 1, "coding progress is saved");

  // errors are explained
  typeCode(example, 'name = "Sam"\nprint(nme)');
  btn(example, "Run").click();
  await until(() => !example.querySelector(".terr").hidden, "an error box appears");
  const err = example.querySelector(".terr").textContent;
  check(/NameError on line 2/.test(err) && /Did you mean 'name'/.test(err), "the error names the line and suggests the fix");

  // lesson 5: input() asks a question inside the page
  d.querySelector(".top, .b.alt") && [...d.querySelectorAll("button")].find((b) => /All lessons/.test(b.textContent)).click();
  openLesson(4);
  [example] = editors();
  btn(example, "Run").click();
  await until(() => !example.querySelector(".tin").hidden, "input() shows an answer box");
  check(/What is your name\?/.test(example.querySelector(".tout").textContent), "the question is shown before the answer");
  example.querySelector(".tinput").value = "Maya";
  btn(example, "Send").click();
  await until(() => /Nice to meet you, Maya/.test(example.querySelector(".tout").textContent), "the answer is used by the program");
  check(example.querySelector(".tin").hidden, "the answer box closes when the program ends");

  // a loop that never ends is stopped
  typeCode(example, "while True:\n    pass");
  btn(example, "Run").click();
  await until(() => /too long/.test(example.querySelector(".fb2").textContent), "a never-ending loop is stopped", 9000);
  check(!btn(example, "Run").disabled, "the Run button works again afterwards");

  // Enter keeps the indent after a colon
  typeCode(example, "if True:");
  const ta = example.querySelector("textarea");
  ta.setSelectionRange(8, 8);
  ta.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  check(ta.value === "if True:\n    ", "Enter after a colon indents the next line");

  // the Playground opens and runs
  [...d.querySelectorAll("button")].find((b) => /All lessons/.test(b.textContent)).click();
  [...d.querySelectorAll("button")].find((b) => /Playground/.test(b.textContent)).click();
  const pg = editors()[0];
  typeCode(pg, "print(2 + 3)");
  btn(pg, "Run").click();
  await until(() => pg.querySelector(".tout").textContent === "5\n", "the Playground runs any code");

  // the bug hunt: broken code to fix
  [...d.querySelectorAll("button")].find((b) => /All lessons/.test(b.textContent)).click();
  [...d.querySelectorAll("button")].find((b) => /Bug hunt/.test(b.textContent)).click();
  check(d.querySelectorAll(".tile").length === bugs.length && /0 of \d+ fixed/.test(d.body.textContent), "the bug hunt lists every bug");
  d.querySelectorAll(".tile")[1].click();
  check(w.location.hash === "#/bug/typo-name", "a bug has its own address");
  const [fix] = editors();
  check(fix.querySelector("textarea").value === bugs[1].practice.starter, "the bug page starts with the broken code");
  btn(fix, "Run").click();
  await until(() => !fix.querySelector(".terr").hidden && /NameError/.test(fix.querySelector(".terr").textContent), "running the broken code shows the error");
  btn(fix, "Check").click();
  await until(() => /Not yet/.test(fix.querySelector(".fb2").textContent), "broken code is not accepted");
  typeCode(fix, bugs[1].practice.solution);
  btn(fix, "Check").click();
  await until(() => /Fixed/.test(fix.querySelector(".fb2").textContent), "the fixed code is accepted");
  check(JSON.parse(w.localStorage.getItem("pystep")).bugs["typo-name"] === 1, "the fixed bug is saved");
  d.querySelector(".b.next").click();
  check(w.location.hash === "#/bug/text-and-number", "Next bug opens the next bug");

  console.log(n + " checks passed");
  process.exit(0);
})();
