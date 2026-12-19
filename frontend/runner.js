"use strict";
// Web Worker. Loads Python (Pyodide) once, then runs the learner's code away from the page,
// so a loop that never ends can be stopped without freezing the lesson.
var PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
var py = null;
function say(m) { postMessage(m); }

function pause(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }

// Loads Python. A weak connection can fail part way, so it tries three times before giving up.
var booting = (async function () {
  for (var attempt = 1; ; attempt++) {
    try {
      say({ t: "status", text: "Downloading Python (a few MB, first time only)…" });
      importScripts(PYODIDE + "pyodide.js");
      var p = await loadPyodide({ indexURL: PYODIDE });
      say({ t: "status", text: "Starting Python…" });
      var r = await fetch("/runner.py");
      if (!r.ok) throw new Error("runner.py " + r.status);
      p.runPython(await r.text());
      py = p;
      say({ t: "ready" });
      return;
    } catch (e) {
      if (attempt >= 3) throw e;
      say({ t: "status", text: "The connection is weak. Trying again…" });
      await pause(1500 * attempt);
    }
  }
})();
booting.catch(function (e) { say({ t: "fatal", text: String(e) }); });

onmessage = async function (ev) {
  var m = ev.data;
  try { await booting; } catch (e) { return; }
  say({ t: "start", id: m.id });
  try {
    var res = py.globals.get("handle")(JSON.stringify(m.req), function (s) { say({ t: "out", id: m.id, s: s }); });
    say({ t: "result", id: m.id, r: JSON.parse(res) });
  } catch (e) {
    say({ t: "fail", id: m.id, text: String(e) });
  }
};
