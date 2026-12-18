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
w.fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve(lessons) });
w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {}; w.confirm = () => true;
w.eval(fs.readFileSync(path.join(root, "frontend/app.js"), "utf8"));

let n = 0;
const check = (cond, name) => { if (!cond) { console.error("FAIL " + name); process.exit(1); } n++; console.log("ok   " + name); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  await sleep(50);
  check(d.querySelectorAll(".tile").length === lessons.length, "home lists every lesson");
  d.querySelector(".tile").click();
  const opts = [...d.querySelectorAll(".opt")];
  const right = lessons[0].quiz.options[lessons[0].quiz.answer];
  const rightBtn = opts.find((b) => b.textContent === right);
  const wrongBtn = opts.find((b) => b.textContent !== right);
  check(opts.length === lessons[0].quiz.options.length, "quiz shows every option");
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
  check(JSON.parse(w.localStorage.getItem("pystep")).done[lessons[0].id] === 1, "progress is saved in the browser");
  d.querySelector(".b:not(.alt)").click();
  check(/2\. /.test(d.querySelector("h2").textContent), "next lesson opens");
  console.log(n + " checks passed");
  process.exit(0);
})();
