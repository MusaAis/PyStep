"use strict";
// The daily review draws from the lesson quizzes and from the extra review-only questions of finished lessons.
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const lessons = JSON.parse(fs.readFileSync(path.join(root, "backend/app/lessons.json"), "utf8"));
const html = fs.readFileSync(path.join(root, "frontend/index.html"), "utf8")
  .replace(/<script src[^>]*><\/script>/g, "").replace(/<link rel="stylesheet"[^>]*>/, "");

function open(done) {
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://localhost/#/review" });
  const w = dom.window;
  w.localStorage.setItem("pystep", JSON.stringify({ done, coded: {}, drafts: {}, bugs: {}, review: { last: "", streak: 0 } }));
  w.fetch = (u) => Promise.resolve({ ok: true, json: () => Promise.resolve(/bugs/.test(u) ? [] : lessons) });
  w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {};
  w.eval(fs.readFileSync(path.join(root, "frontend/app.js"), "utf8"));
  return w;
}
let n = 0;
const check = (cond, name) => { if (!cond) { console.error("FAIL " + name); process.exit(1); } n++; console.log("ok   " + name); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const lesson = lessons.find((l) => l.id === "variables");
  const own = new Set(lesson.quiz.concat(lesson.review).map((q) => q.question));
  const extra = new Set(lesson.review.map((q) => q.question));
  const seen = new Set();
  for (let k = 0; k < 40; k++) {
    const w = open({ variables: 1 });
    await sleep(15);
    const asked = [...w.document.querySelectorAll(".card p")].map((p) => p.textContent).filter((t) => own.has(t));
    if (asked.length !== 1) { console.error("FAIL the review should show one question from a finished lesson (try " + k + ")"); process.exit(1); }
    seen.add(asked[0]);
    w.close();
  }
  check(seen.size > 1 && [...seen].every((q) => own.has(q)), "40 reviews only ask about the finished lesson, and the questions change");
  check([...seen].some((q) => extra.has(q)), "review-only questions are used by the daily review");
  check([...seen].some((q) => !extra.has(q)), "lesson quiz questions are used by the daily review");

  const w = open({});
  await sleep(15);
  check(/Finish a lesson first/.test(w.document.body.textContent), "with no finished lesson the review explains what to do");
  console.log(n + " checks passed");
  process.exit(0);
})();
