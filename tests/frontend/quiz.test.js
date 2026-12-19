"use strict";
// Loads the real frontend in a simulated browser and plays through lesson 1 and the start of lesson 2.
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..", "..");
const lessons = JSON.parse(fs.readFileSync(path.join(root, "backend/app/lessons.json"), "utf8"));
const html = fs.readFileSync(path.join(root, "frontend/index.html"), "utf8")
  .replace(/<script src[^>]*><\/script>/g, "").replace(/<link rel="stylesheet"[^>]*>/, "");
const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://localhost/" });
const w = dom.window, d = w.document;
w.fetch = (u) => Promise.resolve({ ok: true, json: () => Promise.resolve(/bugs/.test(u) ? JSON.parse(fs.readFileSync(path.join(root, "backend/app/bugs.json"), "utf8")) : lessons) });
w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {}; w.confirm = () => true;
w.eval(fs.readFileSync(path.join(root, "frontend/app.js"), "utf8"));

let n = 0;
const check = (cond, name) => { if (!cond) { console.error("FAIL " + name); process.exit(1); } n++; console.log("ok   " + name); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  await sleep(50);
  check(d.querySelectorAll(".tile").length === lessons.length, "home lists every lesson");
  d.querySelector(".tile").click();
  const qs = lessons[0].quiz;
  check(qs.length >= 3, "a lesson has several quiz questions");
  check(/Question 1 of 3/.test(d.body.textContent), "the quiz says which question it is on");
  let opts = [...d.querySelectorAll(".opt")];
  const right = qs[0].options[qs[0].answer];
  const rightBtn = opts.find((b) => b.textContent === right);
  const wrongBtn = opts.find((b) => b.textContent !== right);
  check(opts.length === qs[0].options.length, "quiz shows every option");
  wrongBtn.click();
  check(wrongBtn.classList.contains("tried"), "wrong answer is marked");
  check(opts.every((b) => b.disabled), "all options lock during the cooldown");
  check(/Read the Remember box/.test(d.querySelector(".fb").textContent), "cooldown message tells the learner to read");
  rightBtn.click();
  check(!rightBtn.classList.contains("right"), "a click during the cooldown is ignored");
  await sleep(5400);
  check(!rightBtn.disabled && wrongBtn.disabled, "cooldown ends; tried option stays locked");
  rightBtn.click();
  check(rightBtn.classList.contains("right"), "right answer is marked");
  check(!d.querySelector(".opt.tried"), "no stale wrong mark after the right answer");
  check(d.querySelector(".fb").classList.contains("ok"), "feedback turns to success");
  check(!w.localStorage.getItem("pystep") || !JSON.parse(w.localStorage.getItem("pystep")).done[lessons[0].id], "a lesson is not finished after one question");

  // answer the remaining questions
  for (let k = 1; k < qs.length; k++) {
    d.querySelector(".b.next").click();
    check(new RegExp("Question " + (k + 1) + " of " + qs.length).test(d.body.textContent), "question " + (k + 1) + " opens");
    [...d.querySelectorAll(".opt")].find((b) => b.textContent === qs[k].options[qs[k].answer]).click();
  }
  check(JSON.parse(w.localStorage.getItem("pystep")).done[lessons[0].id] === 1, "progress is saved after the last question");
  d.querySelector(".b.next").click();
  check(/2\. /.test(d.querySelector("h2").textContent), "next lesson opens");

  // daily review: needs a finished lesson, asks three questions, counts the streak
  [...d.querySelectorAll("button")].find((b) => /All lessons/.test(b.textContent)).click();
  [...d.querySelectorAll("button")].find((b) => /Daily review/.test(b.textContent)).click();
  check(/Question 1 of 3/.test(d.body.textContent), "the review asks three questions");
  const all = lessons[0].quiz;
  for (let k = 0; k < 3; k++) {
    const asked = [...d.querySelectorAll(".card p")].map((p) => p.textContent);
    const q = all.find((x) => asked.includes(x.question));
    check(!!q, "the review question comes from a finished lesson");
    [...d.querySelectorAll(".opt")].find((b) => b.textContent === q.options[q.answer]).click();
    if (k < 2) d.querySelector(".b.next").click();
  }
  check(/1 day in a row/.test(d.body.textContent), "finishing the review starts a streak");
  check(JSON.parse(w.localStorage.getItem("pystep")).review.streak === 1, "the streak is saved");
  console.log(n + " checks passed");
  process.exit(0);
})();
