"use strict";
// Saving progress to a file and loading it again, on the page and as plain functions.
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const lessons = JSON.parse(fs.readFileSync(path.join(root, "backend/app/lessons.json"), "utf8"));
const ids = lessons.map((l) => l.id);
const html = fs.readFileSync(path.join(root, "frontend/index.html"), "utf8")
  .replace(/<script src[^>]*><\/script>/g, "").replace(/<link rel="stylesheet"[^>]*>/, "");

function open(saved) {
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://localhost/" });
  const w = dom.window;
  if (saved) w.localStorage.setItem("pystep", JSON.stringify(saved));
  w.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve(lessons) });
  w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {}; w.confirm = () => true;
  w.eval(fs.readFileSync(path.join(root, "frontend/progress.js"), "utf8"));
  w.eval(fs.readFileSync(path.join(root, "frontend/app.js"), "utf8"));
  return w;
}
let n = 0;
const check = (cond, name) => { if (!cond) { console.error("FAIL " + name); process.exit(1); } n++; console.log("ok   " + name); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const read = (w, blob) => new Promise((res) => { const fr = new w.FileReader(); fr.onload = () => res(fr.result); fr.readAsText(blob); });
const press = (w, label) => [...w.document.querySelectorAll("button")].find((b) => b.textContent.includes(label)).click();

(async () => {
  const w = open({ done: { print: 1, math: 1 }, coded: { print: 1 }, drafts: { "lesson:print": "secret draft" }, review: { last: "2026-12-18", streak: 4 } });
  await sleep(60);
  const P = w.Progress;

  // plain functions
  const file = P.toFile({ done: { print: 1, nope: 1 }, coded: {}, review: { last: "2026-12-18", streak: 4 } }, ids, new Date("2026-12-19T10:00:00Z"));
  const back = P.parse(file, ids);
  check(back.ok && back.data.done.print === 1 && !("nope" in back.data.done), "a saved file loads and unknown lessons are left out");
  check(back.data.review.streak === 4 && back.data.review.last === "2026-12-18", "the streak is kept");
  check(!/draft/.test(P.toFile({ done: {}, coded: {}, drafts: { x: "y" }, review: { last: "", streak: 0 } }, ids)), "typed drafts are not put in the file");
  check(!P.parse("not json at all", ids).ok && !P.parse("{}", ids).ok && !P.parse('{"app":"other","version":1}', ids).ok, "files that are not PyStep files are refused");
  check(!P.parse("x".repeat(100001), ids).ok, "a file that is too big is refused");
  const odd = P.parse(JSON.stringify({ app: "pystep", version: 1, done: { print: 2, math: "yes", loops: 1 }, review: { last: "<b>hi</b>", streak: -5 } }), ids);
  check(odd.ok && Object.keys(odd.data.done).join() === "loops" && odd.data.review.last === "" && odd.data.review.streak === 0, "odd values are cleaned, not trusted");
  const have = { done: { print: 1 }, coded: {}, review: { last: "2026-12-10", streak: 2 } };
  const added = P.merge(have, { done: { print: 1, loops: 1 }, coded: { loops: 1 }, review: { last: "2026-12-18", streak: 4 } });
  check(added === 1 && have.done.loops === 1 && have.coded.loops === 1 && have.review.streak === 4, "loading adds lessons and keeps the newer streak");
  const keep = { done: { print: 1 }, coded: {}, review: { last: "2026-12-19", streak: 7 } };
  P.merge(keep, { done: {}, coded: {}, review: { last: "2026-12-18", streak: 9 } });
  check(keep.done.print === 1 && keep.review.streak === 7, "loading never removes progress or a newer streak");

  // the buttons
  let blob = null;
  w.URL.createObjectURL = (b) => { blob = b; return "blob:test"; }; w.URL.revokeObjectURL = () => {};
  w.HTMLAnchorElement.prototype.click = function () { this.clicked = this.download; };
  press(w, "Save my progress");
  check(!!blob && /Saved/.test(w.document.querySelector(".keepnote").textContent), "Save my progress creates a file");
  const saved = JSON.parse(await read(w, blob));
  check(saved.done.print === 1 && saved.done.math === 1 && saved.review.streak === 4 && !("drafts" in saved), "the file holds the progress and nothing private");

  const input = w.document.querySelector("input[type=file]");
  const choose = async (text) => {
    Object.defineProperty(input, "files", { value: [new w.File([text], "p.json")], configurable: true });
    input.dispatchEvent(new w.Event("change"));
    await sleep(60);
  };
  await choose("this is not json");
  check(/not a PyStep/.test(w.document.querySelector(".keepnote").textContent), "a wrong file gets a clear message");
  await choose(JSON.stringify({ app: "pystep", version: 1, done: { loops: 1, while: 1 }, coded: { loops: 1 }, review: { last: "2026-12-19", streak: 5 } }));
  const stored = JSON.parse(w.localStorage.getItem("pystep"));
  check(stored.done.loops === 1 && stored.done.print === 1 && stored.coded.loops === 1, "a good file adds its lessons to the saved progress");
  check(/2 lessons were added/.test(w.document.querySelector(".keepnote").textContent), "the page says how many lessons were added");
  check(/⭐ 4 \/ /.test(w.document.querySelector(".stars").textContent), "the star count on the page is updated");
  check(stored.drafts["lesson:print"] === "secret draft", "drafts on this device are kept");
  console.log(n + " checks passed");
  process.exit(0);
})();
