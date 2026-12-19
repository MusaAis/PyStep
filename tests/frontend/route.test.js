"use strict";
// Every page has its own address, so a refresh, the back button and a shared link open the same page.
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..", "..");
const lessons = JSON.parse(fs.readFileSync(path.join(root, "backend/app/lessons.json"), "utf8"));
const html = fs.readFileSync(path.join(root, "frontend/index.html"), "utf8")
  .replace(/<script src[^>]*><\/script>/g, "").replace(/<link rel="stylesheet"[^>]*>/, "");

function open(hash) {
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "http://localhost/" + hash });
  const w = dom.window;
  w.fetch = (u) => Promise.resolve({ ok: true, json: () => Promise.resolve(/bugs/.test(u) ? JSON.parse(fs.readFileSync(path.join(root, "backend/app/bugs.json"), "utf8")) : lessons) });
  w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {}; w.confirm = () => true;
  w.eval(fs.readFileSync(path.join(root, "frontend/app.js"), "utf8"));
  return w;
}
let n = 0;
const check = (cond, name) => { if (!cond) { console.error("FAIL " + name); process.exit(1); } n++; console.log("ok   " + name); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const title = (w) => (w.document.querySelector("h2") || w.document.querySelector("h1") || {}).textContent || "";
const press = (w, label) => [...w.document.querySelectorAll("button")].find((b) => b.textContent.includes(label)).click();

(async () => {
  let w = open("#/lesson/while");
  await sleep(60);
  check(/While Loops/.test(title(w)), "a lesson link opens that lesson");
  w.close();

  w = open("#/playground");
  await sleep(60);
  check(/Playground/.test(title(w)), "the playground link opens the playground");
  w.close();

  w = open("#/review");
  await sleep(60);
  check(/Daily review/.test(title(w)), "the review link opens the review");
  w.close();

  w = open("#/bug/one-equals");
  await sleep(60);
  check(/One equals sign too few/.test(title(w)), "a bug link opens that bug");
  w.close();

  w = open("#/bugs");
  await sleep(60);
  check(/Bug hunt/.test(title(w)), "the bug list has its own address");
  w.close();

  w = open("#/lesson/no-such-lesson");
  await sleep(60);
  check(w.document.querySelectorAll(".tile").length === lessons.length, "an unknown address shows the home page");
  w.close();

  w = open("");
  await sleep(60);
  w.document.querySelectorAll(".tile")[2].click();
  check(w.location.hash === "#/lesson/math", "opening a lesson changes the address");
  check(/Numbers and Math/.test(title(w)), "the lesson is shown at once");
  press(w, "All lessons");
  check(w.location.hash === "#/", "the back button of the page returns to the home address");
  w.document.querySelectorAll(".tile")[8].click();
  w.location.hash = "#/lesson/print";
  await sleep(60);
  check(/Say Hello/.test(title(w)), "the browser back button changes the page");
  w.location.hash = "#/";
  await sleep(60);
  check(w.document.querySelectorAll(".tile").length === lessons.length, "the address of the home page shows the lessons");
  w.close();

  console.log(n + " checks passed");
  process.exit(0);
})();
