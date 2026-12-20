"use strict";
(function () {
  var COOLDOWNS = [5, 8, 12, 15]; // seconds after the 1st, 2nd, 3rd, 4th+ wrong answer
  var KEYS = ["Tab", "\"", "(", ")", ":", "=", "[", "]", "{", "}", "#"]; // quick keys for phone keyboards
  var PLAYGROUND = "# Type any Python here, then press Run\nname = input(\"What is your name? \")\nprint(\"Hello,\", name)\n";
  var app = document.getElementById("app");
  var lessons = [], bugs = [];
  var progress = { done: {}, coded: {}, drafts: {}, bugs: {}, review: { last: "", streak: 0 } };
  var timer = null;

  try {
    var saved = JSON.parse(localStorage.getItem("pystep") || "null");
    if (saved && saved.done) progress = saved;
  } catch (e) {}
  progress.coded = progress.coded || {};
  progress.drafts = progress.drafts || {};
  progress.review = progress.review || { last: "", streak: 0 };
  progress.bugs = progress.bugs || {};
  function save() { try { localStorage.setItem("pystep", JSON.stringify(progress)); } catch (e) {} }

  function h(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function clear() {
    if (timer) { clearInterval(timer); timer = null; }
    if (window.PyRun) PyRun.stop();
    app.textContent = "";
  }
  function known() {
    return { lessons: lessons.map(function (l) { return l.id; }), bugs: bugs.map(function (b) { return b.id; }) };
  }
  function dayKey(offset) {
    var d = new Date(); d.setDate(d.getDate() + (offset || 0));
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // A code box the learner can edit and run. o: { code, label, keys, draftKey, practice, onPass }
  function editor(o) {
    var box = h("div", "ed");
    var ta = h("textarea", "code-in");
    ta.value = (o.draftKey && progress.drafts[o.draftKey]) || o.code;
    ta.spellcheck = false;
    ["autocapitalize", "autocorrect", "autocomplete"].forEach(function (a) { ta.setAttribute(a, "off"); });
    ta.setAttribute("wrap", "off");
    ta.setAttribute("aria-label", o.label || "Python code editor");
    var wrap = h("div", "cw"), hl = null;
    if (window.Highlight) {  // colors sit behind the see-through textarea
      hl = h("pre", "hl"); hl.setAttribute("aria-hidden", "true");
      wrap.classList.add("hl-on"); wrap.appendChild(hl);
    }
    wrap.appendChild(ta); box.appendChild(wrap);

    var inputs = [], busy = false, runId = 0, fails = 0, escaped = false, draftTimer = null;
    function fit() {
      ta.rows = Math.max(3, Math.min(18, ta.value.split("\n").length + 1));
      if (hl) { hl.textContent = ""; Highlight.render(hl, ta.value + "\n "); }
    }
    if (hl) ta.addEventListener("scroll", function () { hl.scrollTop = ta.scrollTop; hl.scrollLeft = ta.scrollLeft; });
    function insert(text) {
      ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, "end");
      ta.dispatchEvent(new Event("input"));
    }
    ta.addEventListener("input", function () {
      fit();
      if (!o.draftKey) return;
      clearTimeout(draftTimer);
      draftTimer = setTimeout(function () { progress.drafts[o.draftKey] = ta.value; save(); }, 600);
    });
    ta.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); runB.click(); return; }
      if (ev.key === "Tab" && !ev.shiftKey && !escaped) { ev.preventDefault(); insert("    "); return; }
      escaped = ev.key === "Escape"; // Esc then Tab moves on to the next control
      if (ev.key === "Enter" && !ev.shiftKey && !ev.isComposing) {
        var v = ta.value, s = ta.selectionStart, line = v.slice(v.lastIndexOf("\n", s - 1) + 1, s);
        var indent = /^ */.exec(line)[0] + (/:\s*$/.test(line) ? "    " : "");
        ev.preventDefault(); insert("\n" + indent);
      }
    });
    fit();

    if (o.keys) {
      var kb = h("div", "keys");
      KEYS.forEach(function (k) {
        var b = h("button", "key", k);
        b.type = "button";
        b.setAttribute("aria-label", k === "Tab" ? "Insert 4 spaces" : "Insert " + k);
        b.addEventListener("mousedown", function (ev) { ev.preventDefault(); }); // keep the keyboard open
        b.onclick = function () { ta.focus(); insert(k === "Tab" ? "    " : k); };
        kb.appendChild(b);
      });
      box.appendChild(kb);
    }

    var bar = h("div", "row");
    var runB = h("button", "eb go", "▶ Run");
    var checkB = o.practice ? h("button", "eb ok", "✅ Check my work") : null;
    var stopB = h("button", "eb", "■ Stop"); stopB.hidden = true;
    var resetB = h("button", "eb", "↺ Start again");
    var hintB = o.practice ? h("button", "eb", "💡 Hint") : null;
    var ansB = o.practice ? h("button", "eb", "👀 Show an answer") : null;
    if (ansB) ansB.hidden = true;
    [runB, checkB, stopB, resetB, hintB, ansB].forEach(function (b) { if (b) { b.type = "button"; bar.appendChild(b); } });
    box.appendChild(bar);

    var st = h("div", "fb2"); st.setAttribute("role", "status"); st.setAttribute("aria-live", "polite");
    var help = h("div", "help"); help.hidden = true;
    var term = h("div", "term"); term.hidden = true;
    var tout = h("pre", "tout");
    var perr = h("div", "terr"); perr.hidden = true;
    var tin = h("div", "tin"); tin.hidden = true;
    var inp = h("input", "tinput");
    inp.type = "text"; inp.setAttribute("aria-label", "Type your answer here");
    ["autocapitalize", "autocorrect", "autocomplete"].forEach(function (a) { inp.setAttribute(a, "off"); });
    inp.setAttribute("enterkeyhint", "send");
    var sendB = h("button", "eb go", "Send ↵"); sendB.type = "button";
    tin.appendChild(h("span", "caret", "›")); tin.appendChild(inp); tin.appendChild(sendB);
    term.appendChild(tout); term.appendChild(perr); term.appendChild(tin);
    box.appendChild(term); box.appendChild(st); box.appendChild(help);

    function setBusy(v) {
      busy = v; runB.disabled = v; stopB.hidden = !v;
      [checkB, resetB, hintB, ansB].forEach(function (b) { if (b) b.disabled = v; });
    }
    function say(text, cls) { st.className = "fb2" + (cls ? " " + cls : ""); st.textContent = text; }
    function showError(e) {
      perr.hidden = false; perr.textContent = "";
      perr.appendChild(h("b", null, "⚠️ " + e.kind + (e.line ? " on line " + e.line : "")));
      if (e.code) perr.appendChild(h("pre", "ecode", e.code));
      if (e.message) perr.appendChild(h("div", null, "Python says: " + e.message));
      if (e.hint) perr.appendChild(h("div", "ehint", "💡 " + e.hint));
    }
    function problem(r) { // timeouts and start-up failures, shared by Run and Check
      if (r.timeout) say("⏱️ That took too long, so I stopped it. Does a loop never end? Something inside the loop must change.", "bad");
      else if (r.stopped) say("Stopped.");
      else say("Python could not start. Check your internet connection, then press Run to try again.", "bad");
    }

    function exec() {
      var me = ++runId;
      term.hidden = false; tout.textContent = ""; perr.hidden = true; tin.hidden = true; say("");
      setBusy(true);
      PyRun.run(ta.value, inputs.slice(), function (s) { if (me === runId) tout.textContent += s; }, function (t) { if (me === runId) say(t); })
        .then(function (r) {
          if (me !== runId) return;
          setBusy(false);
          if (r.fatal || r.timeout || r.stopped) return problem(r);
          if (r.error) { say(""); return showError(r.error); }
          if (r.needs_input) { say("The program is asking you a question. Type your answer below."); tin.hidden = false; inp.value = ""; inp.focus(); return; }
          say(r.note || "✔ The program finished.", r.note ? "" : "ok");
        });
    }
    runB.onclick = function () { if (busy) return; inputs = []; exec(); };
    function answer() { if (busy || tin.hidden) return; inputs.push(inp.value); exec(); }
    sendB.onclick = answer;
    inp.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); answer(); } });
    stopB.onclick = function () { runId++; PyRun.stop(); setBusy(false); tin.hidden = true; say("Stopped."); };
    resetB.onclick = function () {
      runId++; inputs = []; ta.value = o.code; fit(); term.hidden = true; help.hidden = true; say("");
      if (o.draftKey) { delete progress.drafts[o.draftKey]; save(); }
    };

    if (o.practice) {
      var p = o.practice;
      checkB.onclick = function () {
        if (busy) return;
        setBusy(true); say("Checking…"); help.hidden = true;
        PyRun.grade(ta.value, p, function (t) { say(t); }).then(function (r) {
          setBusy(false);
          if (r.fatal || r.timeout || r.stopped) return problem(r);
          if (r.ok) { say(o.passText || "🎉 Correct! You wrote real Python. Now try the quiz below.", "ok"); if (o.onPass) o.onPass(); return; }
          fails++;
          say("Not yet: " + r.tell, "bad");
          term.hidden = false; tout.textContent = r.out || ""; tin.hidden = true; perr.hidden = true;
          if (r.error) showError(r.error);
          if (fails >= 2) ansB.hidden = false;
        });
      };
      hintB.onclick = function () { help.hidden = false; help.textContent = "💡 " + p.hint; };
      ansB.onclick = function () {
        help.hidden = false; help.textContent = "";
        help.appendChild(h("div", "label", "One possible answer"));
        var sol = h("pre");
        if (window.Highlight) Highlight.render(sol, p.solution); else sol.textContent = p.solution;
        help.appendChild(sol);
      };
    }
    return box;
  }

  // Asks questions one after another. o: { cool (text shown during the cooldown), tip (element to pulse), onDone(area) }
  function quizBox(list, o) {
    var box = h("div"), cur = 0;
    function show() {
      box.textContent = "";
      var q = list[cur], wrong = 0, won = false, buttons = [];
      box.appendChild(h("div", "label", "Question " + (cur + 1) + " of " + list.length));
      box.appendChild(h("p", null, q.question));
      var opsBox = h("div"), fb = h("div", "fb"), nx = h("div", "row");
      fb.setAttribute("role", "status"); fb.setAttribute("aria-live", "polite");
      box.appendChild(opsBox); box.appendChild(fb); box.appendChild(nx);

      function setDisabled(v) { buttons.forEach(function (b) { if (!b.classList.contains("tried")) b.disabled = v; }); }
      function cooldown(secs) {
        setDisabled(true);
        if (o.tip) {
          o.tip.classList.remove("pulse"); void o.tip.offsetWidth; o.tip.classList.add("pulse");
          o.tip.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        var left = secs;
        function tick() {
          if (left <= 0) {
            clearInterval(timer); timer = null;
            fb.className = "fb bad"; fb.textContent = "Ready! Read each answer slowly, then pick again.";
            setDisabled(false); return;
          }
          fb.className = "fb bad";
          fb.textContent = "⏳ Not quite. " + o.cool + " Try again in " + left + "…";
          left--;
        }
        tick(); timer = setInterval(tick, 1000);
      }
      shuffle(q.options.map(function (t, idx) { return { t: t, ok: idx === q.answer }; })).forEach(function (it) {
        var b = h("button", "opt", it.t);
        b.onclick = function () {
          if (won || b.disabled) return;
          if (it.ok) {
            won = true;
            buttons.forEach(function (x) { x.classList.remove("tried"); x.disabled = true; });
            b.classList.add("right");
            fb.className = "fb ok"; fb.textContent = "🎉 " + q.success;
            if (cur < list.length - 1) {
              var more = h("button", "b next", "Next question →");
              more.onclick = function () { cur++; show(); };
              nx.appendChild(more); more.focus();
            } else {
              o.onDone(nx);
            }
          } else {
            b.classList.add("tried"); b.disabled = true;
            cooldown(COOLDOWNS[Math.min(wrong, COOLDOWNS.length - 1)]);
            wrong++;
          }
        };
        buttons.push(b); opsBox.appendChild(b);
      });
    }
    show();
    return box;
  }

  // Every page has an address like #/lesson/loops, so refresh, back and shared links work.
  var current = null;
  function go(path) {
    current = path;
    if (location.hash !== "#" + path) {
      try { location.hash = path; } catch (e) {}
    }
    render(path);
  }
  function render(path) {
    var m = /^\/lesson\/([\w-]+)$/.exec(path);
    if (m) {
      for (var i = 0; i < lessons.length; i++) if (lessons[i].id === m[1]) return lesson(i);
      return home();
    }
    if (path === "/playground") return playground();
    if (path === "/review") return review();
    if (path === "/bugs") return bugList();
    var b = /^\/bug\/([\w-]+)$/.exec(path);
    if (b) {
      for (var k = 0; k < bugs.length; k++) if (bugs[k].id === b[1]) return bugPage(k);
      return bugList();
    }
    home();
  }
  window.addEventListener("hashchange", function () {
    var path = location.hash.replace(/^#/, "") || "/";
    if (lessons.length && path !== current) { current = path; render(path); }
  });

  function home() {
    clear();
    var n = Object.keys(progress.done).length;
    var top = h("div", "top");
    top.appendChild(h("h1", null, "🐍 PyStep"));
    top.appendChild(h("span", "stars", "⭐ " + n + " / " + lessons.length));
    app.appendChild(top);
    app.appendChild(h("p", null, "Pick a lesson. Each one has a simple story, an example you can run, a memory trick, a coding task, and a quiz. Do them in order!"));
    var bar = h("div", "bar"), fill = h("i");
    fill.style.width = (lessons.length ? n / lessons.length * 100 : 0) + "%";
    bar.appendChild(fill); app.appendChild(bar);
    var map = h("div", "map");
    lessons.forEach(function (ls, i) {
      var done = !!progress.done[ls.id];
      var b = h("button", "tile" + (done ? " done" : ""));
      b.appendChild(h("span", "e", ls.emoji));
      b.appendChild(h("b", null, (i + 1) + ". " + ls.title));
      b.appendChild(document.createElement("br"));
      b.appendChild(h("small", null, (done ? "⭐ Done" : "Not yet") + (progress.coded[ls.id] ? " · 💻 Coded" : "")));
      b.onclick = function () { go("/lesson/" + ls.id); };
      map.appendChild(b);
    });
    app.appendChild(map);
    var row = h("div", "row");
    var rv = h("button", "b", progress.review.last === dayKey(0) ? "🔁 Review again" : "🔁 Daily review");
    rv.onclick = function () { go("/review"); }; row.appendChild(rv);
    if (bugs.length) {
      var bh = h("button", "b", "🐛 Bug hunt"); bh.onclick = function () { go("/bugs"); }; row.appendChild(bh);
    }
    var pg = h("button", "b", "🧪 Playground"); pg.onclick = function () { go("/playground"); }; row.appendChild(pg);
    var rs = h("button", "b alt", "Start over");
    rs.onclick = function () {
      if (window.confirm("Erase all your stars and start over?")) { progress = { done: {}, coded: {}, drafts: {}, bugs: {}, review: { last: "", streak: 0 } }; save(); go("/"); }
    };
    row.appendChild(rs);
    app.appendChild(row);

    var keep = h("div", "row");
    var sv = h("button", "b alt", "💾 Save my progress");
    sv.onclick = function () {
      var blob = new Blob([Progress.toFile(progress, known())], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = "pystep-progress.json";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      note.textContent = "Saved. Keep the file safe. Load it on another device to continue.";
    };
    var ld = h("button", "b alt", "📂 Load progress");
    var pick = h("input"); pick.type = "file"; pick.accept = ".json,application/json"; pick.hidden = true;
    pick.setAttribute("aria-label", "Choose a PyStep progress file");
    ld.onclick = function () { pick.click(); };
    pick.onchange = function () {
      var f = pick.files && pick.files[0]; if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        var r = Progress.parse(String(fr.result), known());
        if (!r.ok) { note.textContent = r.why; return; }
        var added = Progress.merge(progress, r.data); save(); home();
        var n2 = app.querySelector(".keepnote");
        if (n2) n2.textContent = added ? "Loaded. " + added + (added === 1 ? " item was" : " items were") + " added." : "Loaded. Nothing new was in the file.";
      };
      fr.onerror = function () { note.textContent = "The file could not be read."; };
      fr.readAsText(f);
      pick.value = "";
    };
    keep.appendChild(sv); keep.appendChild(ld); keep.appendChild(pick);
    var note = h("p", "keepnote small"); note.setAttribute("role", "status");
    app.appendChild(keep); app.appendChild(note);
  }

  function bugList() {
    clear(); window.scrollTo(0, 0);
    var bk = h("button", "b alt", "← All lessons"); bk.onclick = function () { go("/"); }; app.appendChild(bk);
    var n = bugs.filter(function (b) { return progress.bugs[b.id]; }).length;
    var c = h("div", "card");
    c.appendChild(h("h2", null, "🐛 Bug hunt"));
    c.appendChild(h("p", null, "Each program below is broken. Find the bug and fix it. This is what real programmers do all day. " + n + " of " + bugs.length + " fixed."));
    var map = h("div", "map");
    bugs.forEach(function (b, i) {
      var t = h("button", "tile" + (progress.bugs[b.id] ? " done" : ""));
      t.appendChild(h("b", null, (i + 1) + ". " + b.title));
      t.appendChild(document.createElement("br"));
      t.appendChild(h("small", null, progress.bugs[b.id] ? "✅ Fixed" : "Still broken"));
      t.onclick = function () { go("/bug/" + b.id); };
      map.appendChild(t);
    });
    c.appendChild(map); app.appendChild(c);
  }

  function bugPage(i) {
    clear(); window.scrollTo(0, 0);
    var b = bugs[i];
    var bk = h("button", "b alt", "← All bugs"); bk.onclick = function () { go("/bugs"); }; app.appendChild(bk);
    var c = h("div", "card");
    c.appendChild(h("h2", null, "🐛 " + (i + 1) + ". " + b.title));
    c.appendChild(h("p", null, "🎯 " + b.goal));
    c.appendChild(h("p", "small", "Press Run to see what goes wrong, fix the code, then press Check my work."));
    var after = h("div", "row");
    c.appendChild(editor({
      code: b.practice.starter, practice: b.practice, keys: true, draftKey: "bug:" + b.id, label: "Bug hunt code editor",
      passText: "🎉 Fixed! You found the bug.",
      onPass: function () {
        progress.bugs[b.id] = 1; save();
        if (after.childNodes.length) return;
        var nx = h("button", "b next", i < bugs.length - 1 ? "Next bug →" : "All bugs");
        nx.onclick = function () { go(i < bugs.length - 1 ? "/bug/" + bugs[i + 1].id : "/bugs"); };
        after.appendChild(nx);
      }
    }));
    c.appendChild(after);
    app.appendChild(c);
  }

  function playground() {
    clear(); window.scrollTo(0, 0);
    var bk = h("button", "b alt", "← All lessons"); bk.onclick = function () { go("/"); }; app.appendChild(bk);
    var c = h("div", "card");
    c.appendChild(h("h2", null, "🧪 Playground"));
    c.appendChild(h("p", null, "Write any Python you like and press Run. When your program uses input(), it will ask you the question right here."));
    c.appendChild(editor({ code: PLAYGROUND, keys: true, draftKey: "playground", label: "Playground code editor" }));
    app.appendChild(c);
  }

  function lesson(i) {
    clear(); window.scrollTo(0, 0);
    var ls = lessons[i];
    var bk = h("button", "b alt", "← All lessons"); bk.onclick = function () { go("/"); }; app.appendChild(bk);

    var c1 = h("div", "card");
    c1.appendChild(h("h2", null, ls.emoji + " " + (i + 1) + ". " + ls.title));
    c1.appendChild(h("p", "story", ls.story));
    c1.appendChild(h("div", "label", "Code (you can change it and press Run)"));
    c1.appendChild(editor({ code: ls.code, label: "Example code" }));
    c1.appendChild(h("div", "label", "What the computer shows"));
    c1.appendChild(h("div", "out", ls.output));
    var tip = h("p", "tip"); tip.id = "tip";
    tip.appendChild(h("span", null, "🧠 "));
    tip.appendChild(h("b", null, "Remember: "));
    tip.appendChild(document.createTextNode(ls.remember));
    c1.appendChild(tip);
    var ch = h("p"); ch.appendChild(h("span", null, "🎯 ")); ch.appendChild(h("b", null, "Your turn: "));
    ch.appendChild(document.createTextNode(ls.challenge)); c1.appendChild(ch);
    var pr = ls.practice || null; // older servers send no practice data: the box is then a blank editor
    c1.appendChild(editor({
      code: pr ? pr.starter : "# Write your code here\n", practice: pr, keys: true, draftKey: "lesson:" + ls.id, label: "Your turn code editor",
      onPass: function () { progress.coded[ls.id] = 1; save(); }
    }));
    app.appendChild(c1);

    var c2 = h("div", "card");
    c2.appendChild(h("h2", null, "Quiz time"));
    c2.appendChild(quizBox(ls.quiz, {
      tip: tip,
      cool: "Read the Remember box and the story again, very carefully.",
      onDone: function (area) {
        progress.done[ls.id] = 1; save();
        var last = i >= lessons.length - 1;
        var nb = h("button", "b next", last ? "Finish 🏆" : "Next lesson →");
        nb.onclick = function () { last ? go("/") : go("/lesson/" + lessons[i + 1].id); };
        area.appendChild(nb); nb.focus();
      }
    }));
    app.appendChild(c2);
  }

  function review() {
    clear(); window.scrollTo(0, 0);
    var bk = h("button", "b alt", "← All lessons"); bk.onclick = function () { go("/"); }; app.appendChild(bk);
    var c = h("div", "card");
    c.appendChild(h("h2", null, "🔁 Daily review"));
    var pool = [];
    lessons.forEach(function (ls) { if (progress.done[ls.id]) ls.quiz.concat(ls.review || []).forEach(function (q) { pool.push(q); }); });
    if (!pool.length) {
      c.appendChild(h("p", null, "Finish a lesson first. Then three questions from the lessons you have done will wait for you here every day."));
      app.appendChild(c); return;
    }
    c.appendChild(h("p", null, "Three questions from lessons you already finished. A little practice every day makes it stick."));
    c.appendChild(quizBox(shuffle(pool.slice()).slice(0, 3), {
      cool: "Think about the answers again.",
      onDone: function (area) {
        var r = progress.review, today = dayKey(0);
        if (r.last !== today) { r.streak = r.last === dayKey(-1) ? r.streak + 1 : 1; r.last = today; save(); }
        area.appendChild(h("p", "fb ok", "🔥 " + r.streak + (r.streak === 1 ? " day" : " days") + " in a row"));
        var done = h("button", "b next", "Back to lessons"); done.onclick = function () { go("/"); };
        area.appendChild(done); done.focus();
      }
    }));
    app.appendChild(c);
  }

  var base = (window.PYSTEP_CONFIG && window.PYSTEP_CONFIG.apiBase) || "";
  function getJSON(path) { return fetch(base + path).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  Promise.all([getJSON("/api/lessons"), getJSON("/api/bugs").catch(function () { return []; })])  // an older server has no bugs
    .then(function (d) {
      lessons = d[0]; bugs = Array.isArray(d[1]) ? d[1] : [];
      var p = location.hash.replace(/^#/, "") || "/"; current = p; render(p);
      // Start loading Python while the learner reads, so the first Run is quick.
      var idle = window.requestIdleCallback || function (f) { setTimeout(f, 1500); };
      if (window.PyRun) idle(function () { PyRun.warm(); });
      if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register("/sw.js").catch(function () {});
    })
    .catch(function () {
      app.textContent = "";
      app.appendChild(h("p", null, "The lessons could not load. Check your internet and refresh the page."));
    });
})();
