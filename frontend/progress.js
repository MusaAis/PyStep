"use strict";
// Saving and loading a learner's progress as a small file, so it can move to another phone or computer.
window.Progress = (function () {
  var MAX_BYTES = 100000;
  var DAY = /^\d{4}-\d{2}-\d{2}$/;

  function pick(map, ids) {
    var out = {};
    Object.keys(map || {}).forEach(function (k) { if (ids.indexOf(k) >= 0 && map[k] === 1) out[k] = 1; });
    return out;
  }

  // The text of the file to download.
  function toFile(progress, known, now) {
    return JSON.stringify({
      app: "pystep", version: 1, saved: (now || new Date()).toISOString(),
      done: pick(progress.done, known.lessons), coded: pick(progress.coded, known.lessons), bugs: pick(progress.bugs, known.bugs),
      review: { last: progress.review.last, streak: progress.review.streak }
    }, null, 1);
  }

  // Reads the text of a file. Returns { ok: true, data } or { ok: false, why }. Lessons this site does not have are ignored.
  function parse(text, known) {
    if (typeof text !== "string" || text.length > MAX_BYTES) return { ok: false, why: "That file is too big to be a PyStep file." };
    var d;
    try { d = JSON.parse(text); } catch (e) { return { ok: false, why: "That file is not a PyStep progress file." }; }
    if (!d || d.app !== "pystep" || d.version !== 1) return { ok: false, why: "That file is not a PyStep progress file." };
    var r = d.review || {};
    var streak = Number(r.streak);
    return {
      ok: true,
      data: {
        done: pick(d.done, known.lessons), coded: pick(d.coded, known.lessons), bugs: pick(d.bugs, known.bugs),
        review: {
          last: typeof r.last === "string" && DAY.test(r.last) ? r.last : "",
          streak: isFinite(streak) && streak >= 0 && streak < 100000 ? Math.floor(streak) : 0
        }
      }
    };
  }

  // Adds the loaded progress (returns how many lessons and fixed bugs are new) to what is already there. Nothing the learner has done is removed.
  function merge(progress, data) {
    var before = Object.keys(progress.done).length + Object.keys(progress.bugs).length;
    Object.keys(data.done).forEach(function (k) { progress.done[k] = 1; });
    Object.keys(data.bugs).forEach(function (k) { progress.bugs[k] = 1; });
    Object.keys(data.coded).forEach(function (k) { progress.coded[k] = 1; });
    if (data.review.last > progress.review.last) progress.review = { last: data.review.last, streak: data.review.streak };
    return Object.keys(progress.done).length + Object.keys(progress.bugs).length - before;
  }

  return { toFile: toFile, parse: parse, merge: merge };
})();
