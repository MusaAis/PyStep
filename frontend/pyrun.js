"use strict";
// Talks to the Python worker. One program runs at a time. If it takes too long the worker is
// stopped and a fresh one starts on the next run, so the page itself never freezes.
window.PyRun = (function () {
  var worker = null, cur = null, seq = 0, lastStatus = "";
  var RUN_MS = 5000, GRADE_MS = 8000;  // time allowed once Python has started the program

  function finish(r) {
    if (!cur) return;
    clearTimeout(cur.timer);
    var c = cur; cur = null; c.resolve(r);
  }
  function kill(r) {
    if (worker) worker.terminate();
    worker = null;
    finish(r);
  }
  function spawn() {
    lastStatus = "";
    worker = new Worker("/runner.js");
    worker.onmessage = function (ev) {
      var m = ev.data;
      if (m.t === "status") lastStatus = m.text;
      if (m.t === "ready") lastStatus = "";
      if (m.t === "fatal") { kill({ fatal: m.text }); return; }  // also when nobody is waiting, so the next run starts fresh
      if (!cur) return;
      if (m.t === "status") cur.onStatus(m.text);
      else if (m.t === "start" && m.id === cur.id) cur.timer = setTimeout(function () { kill({ timeout: true }); }, cur.ms);
      else if (m.t === "out" && m.id === cur.id) cur.onOut(m.s);
      else if (m.t === "result" && m.id === cur.id) finish(m.r);
      else if (m.t === "fail" && m.id === cur.id) finish({ fatal: m.text });
    };
    worker.onerror = function (e) { kill({ fatal: (e && e.message) || "worker error" }); };
  }
  function call(req, ms, onOut, onStatus) {
    return new Promise(function (resolve) {
      if (typeof Worker === "undefined") return resolve({ fatal: "no Worker" });
      if (cur) return resolve({ busy: true });
      if (!worker) spawn();
      cur = { id: ++seq, ms: ms, resolve: resolve, timer: null, onOut: onOut || function () {}, onStatus: onStatus || function () {} };
      if (lastStatus) cur.onStatus(lastStatus);
      worker.postMessage({ id: cur.id, req: req });
    });
  }
  // Starts loading Python in the background, unless the learner asked their phone to save data.
  function warm() {
    var c = navigator.connection;
    if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ""))) return;
    if (!worker && typeof Worker !== "undefined") spawn();
  }
  return {
    warm: warm,
    run: function (src, inputs, onOut, onStatus) { return call({ mode: "run", src: src, inputs: inputs }, RUN_MS, onOut, onStatus); },
    grade: function (src, practice, onStatus) { return call({ mode: "grade", src: src, practice: practice }, GRADE_MS, null, onStatus); },
    stop: function () { if (cur) kill({ stopped: true }); }
  };
})();
