"use strict";
// Colors Python code. tokens() cuts the text into pieces with a kind, render() writes them as spans.
// The editor shows these colors behind a see-through textarea, so typing works as usual.
window.Highlight = (function () {
  var KEYWORDS = {};
  ("False None True and as assert break class continue def del elif else except finally for from global if import " +
   "in is lambda nonlocal not or pass raise return try while with yield").split(" ").forEach(function (w) { KEYWORDS[w] = 1; });
  var BUILTINS = {};
  ("print input int str float bool len range list dict set tuple type open abs round min max sum sorted enumerate zip " +
   "isinstance append").split(" ").forEach(function (w) { BUILTINS[w] = 1; });
  var CLASS = { keyword: "tk-kw", builtin: "tk-fn", string: "tk-str", number: "tk-num", comment: "tk-cm" };
  var NUMBER = /^(\d[\d_]*(\.\d*)?|\.\d+)([eE][+-]?\d+)?/;
  var WORD = /^[A-Za-z_][A-Za-z_0-9]*/;

  function tokens(src) {
    var out = [], i = 0, n = src.length;
    function push(kind, text) {
      if (!text) return;
      var last = out[out.length - 1];
      if (last && last[0] === kind && kind === "plain") last[1] += text; else out.push([kind, text]);
    }
    while (i < n) {
      var c = src.charAt(i), m, j;
      if (c === "#") {
        j = src.indexOf("\n", i); if (j < 0) j = n;
        push("comment", src.slice(i, j)); i = j;
      } else if (c === '"' || c === "'") {
        var triple = src.substr(i, 3) === c + c + c;
        j = i + (triple ? 3 : 1);
        while (j < n) {
          if (src.charAt(j) === "\\") { j += 2; continue; }
          if (triple) { if (src.substr(j, 3) === c + c + c) { j += 3; break; } }
          else { if (src.charAt(j) === c) { j++; break; } if (src.charAt(j) === "\n") break; }
          j++;
        }
        j = Math.min(j, n);
        push("string", src.slice(i, j)); i = j;
      } else if ((m = NUMBER.exec(src.slice(i, i + 40))) && /[0-9.]/.test(c) && (c !== "." || /[0-9]/.test(src.charAt(i + 1)))) {
        push("number", m[0]); i += m[0].length;
      } else if ((m = WORD.exec(src.slice(i, i + 80)))) {
        var w = m[0];
        push(KEYWORDS[w] ? "keyword" : BUILTINS[w] ? "builtin" : "plain", w); i += w.length;
      } else {
        push("plain", c); i++;
      }
    }
    return out;
  }

  function render(parent, src) {
    tokens(src).forEach(function (t) {
      if (t[0] === "plain") { parent.appendChild(document.createTextNode(t[1])); return; }
      var s = document.createElement("span");
      s.className = CLASS[t[0]]; s.textContent = t[1];
      parent.appendChild(s);
    });
  }
  return { tokens: tokens, render: render };
})();
