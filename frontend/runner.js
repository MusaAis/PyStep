"use strict";
// Web Worker. Loads Python (Pyodide) once, then runs the learner's code away from the page,
// so a loop that never ends can be stopped without freezing the lesson.
var PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.27.7/full/";
var py = null;
function say(m) { postMessage(m); }

var booting = (async function () {
  say({ t: "status", text: "Downloading Python (a few MB, first time only)…" });
  importScripts(PYODIDE + "pyodide.js");
  var p = await loadPyodide({ indexURL: PYODIDE });
  say({ t: "status", text: "Starting Python…" });
  var r = await fetch("/runner.py");
  if (!r.ok) throw new Error("runner.py " + r.status);
  p.runPython(await r.text());
  py = p;
  say({ t: "ready" });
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
