"use strict";
(function () {
  var COOLDOWNS = [5, 8, 12, 15]; // seconds after the 1st, 2nd, 3rd, 4th+ wrong answer
  var app = document.getElementById("app");
  var lessons = [];
  var progress = { done: {} };
  var timer = null;

  try {
    var saved = JSON.parse(localStorage.getItem("pystep") || "null");
    if (saved && saved.done) progress = saved;
  } catch (e) {}
  function save() { try { localStorage.setItem("pystep", JSON.stringify(progress)); } catch (e) {} }

  function h(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function clear() { if (timer) { clearInterval(timer); timer = null; } app.textContent = ""; }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function home() {
    clear();
    var n = Object.keys(progress.done).length;
    var top = h("div", "top");
    top.appendChild(h("h1", null, "🐍 PyStep"));
    top.appendChild(h("span", "stars", "⭐ " + n + " / " + lessons.length));
    app.appendChild(top);
    app.appendChild(h("p", null, "Pick a lesson. Each one has a simple story, an example, a memory trick, and a quiz. Do them in order!"));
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
      b.appendChild(h("small", null, done ? "⭐ Done" : "Not yet"));
      b.onclick = function () { lesson(i); };
      map.appendChild(b);
    });
    app.appendChild(map);
    var rs = h("button", "b alt", "Start over");
    rs.onclick = function () {
      if (window.confirm("Erase all your stars and start over?")) { progress = { done: {} }; save(); home(); }
    };
    app.appendChild(rs);
  }

  function lesson(i) {
    clear(); window.scrollTo(0, 0);
    var ls = lessons[i], q = ls.quiz;
    var bk = h("button", "b alt", "← All lessons"); bk.onclick = home; app.appendChild(bk);

    var c1 = h("div", "card");
    c1.appendChild(h("h2", null, ls.emoji + " " + (i + 1) + ". " + ls.title));
    c1.appendChild(h("p", "story", ls.story));
    c1.appendChild(h("div", "label", "Code"));
    c1.appendChild(h("pre", null, ls.code));
    c1.appendChild(h("div", "label", "What the computer shows"));
    c1.appendChild(h("div", "out", ls.output));
    var tip = h("p", "tip"); tip.id = "tip";
    tip.appendChild(h("span", null, "🧠 "));
    tip.appendChild(h("b", null, "Remember: "));
    tip.appendChild(document.createTextNode(ls.remember));
    c1.appendChild(tip);
    var ch = h("p"); ch.appendChild(h("span", null, "🎯 ")); ch.appendChild(h("b", null, "Your turn: "));
    ch.appendChild(document.createTextNode(ls.challenge)); c1.appendChild(ch);
    app.appendChild(c1);

    var c2 = h("div", "card");
    c2.appendChild(h("h2", null, "Quiz time"));
    c2.appendChild(h("p", null, q.question));
    var opsBox = h("div"), fb = h("div", "fb"), nx = h("div", "row");
    fb.setAttribute("role", "status"); fb.setAttribute("aria-live", "polite");
    c2.appendChild(opsBox); c2.appendChild(fb); c2.appendChild(nx); app.appendChild(c2);

    var items = shuffle(q.options.map(function (t, idx) { return { t: t, ok: idx === q.answer }; }));
    var buttons = [], wrong = 0, won = false;

    function setDisabled(v) { buttons.forEach(function (b) { if (!b.classList.contains("tried")) b.disabled = v; }); }

    function cooldown(secs) {
      setDisabled(true);
      tip.classList.remove("pulse"); void tip.offsetWidth; tip.classList.add("pulse");
      tip.scrollIntoView({ behavior: "smooth", block: "center" });
      var left = secs;
      function tick() {
        if (left <= 0) {
          clearInterval(timer); timer = null;
          fb.className = "fb bad"; fb.textContent = "Ready! Read each answer slowly, then pick again.";
          setDisabled(false); return;
        }
        fb.className = "fb bad";
        fb.textContent = "⏳ Not quite. Read the Remember box and the story again, very carefully. Try again in " + left + "…";
        left--;
      }
      tick(); timer = setInterval(tick, 1000);
    }

    items.forEach(function (it) {
      var b = h("button", "opt", it.t);
      b.onclick = function () {
        if (won || b.disabled) return;
        if (it.ok) {
          won = true;
          buttons.forEach(function (x) { x.classList.remove("tried"); x.disabled = true; });
          b.classList.add("right");
          fb.className = "fb ok"; fb.textContent = "🎉 " + q.success;
          progress.done[ls.id] = 1; save();
          var last = i >= lessons.length - 1;
          var nb = h("button", "b", last ? "Finish 🏆" : "Next lesson →");
          nb.onclick = function () { last ? home() : lesson(i + 1); };
          nx.appendChild(nb); nb.focus();
        } else {
          b.classList.add("tried"); b.disabled = true;
          cooldown(COOLDOWNS[Math.min(wrong, COOLDOWNS.length - 1)]);
          wrong++;
        }
      };
      buttons.push(b); opsBox.appendChild(b);
    });
  }

  fetch(((window.PYSTEP_CONFIG && window.PYSTEP_CONFIG.apiBase) || "") + "/api/lessons")
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (d) { lessons = d; home(); })
    .catch(function () {
      app.textContent = "";
      app.appendChild(h("p", null, "The lessons could not load. Check your internet and refresh the page."));
    });
})();
