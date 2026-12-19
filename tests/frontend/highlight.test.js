"use strict";
// The code colors: what each kind of text becomes, and that the editor shows them without changing the code.
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const w = new JSDOM("<!DOCTYPE html><div id=app></div>", { runScripts: "outside-only", url: "http://localhost/" }).window;
w.eval(fs.readFileSync(path.join(root, "frontend/highlight.js"), "utf8"));
const H = w.Highlight;
const kinds = (src) => H.tokens(src).filter((t) => t[0] !== "plain").map((t) => t[0] + ":" + t[1]);

let n = 0;
const check = (cond, name) => { if (!cond) { console.error("FAIL " + name); process.exit(1); } n++; console.log("ok   " + name); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

check(same(kinds('print("Hi")'), ["builtin:print", 'string:"Hi"']), "functions and strings get colors");
check(same(kinds("for i in range(3):"), ["keyword:for", "keyword:in", "builtin:range", "number:3"]), "keywords, builtins and numbers");
check(same(kinds("x = 3.14  # pi"), ["number:3.14", "comment:# pi"]), "decimals and comments");
check(same(kinds('s = "a # not a comment"'), ['string:"a # not a comment"']), "a hash inside a string stays part of the string");
check(same(kinds("s = 'it\\'s'"), ["string:'it\\'s'"]), "an escaped quote does not end the string");
check(same(kinds('print("open'), ["builtin:print", 'string:"open']), "an unfinished string does not swallow the next line");
check(same(kinds('a = "x\nb = 2'), ['string:"x', "number:2"]), "the next line is colored normally after an unfinished string");
check(same(kinds('t = """one\ntwo"""\nz = 1'), ['string:"""one\ntwo"""', "number:1"]), "triple quotes run over many lines");
check(same(kinds("count2 = 5"), ["number:5"]), "a digit inside a name is not a number");
check(same(kinds("printer = 1"), ["number:1"]), "a name that starts like print is not a function color");
for (const src of ['print("x")\n', "while True:\n    pass", "'''", '"\\', "# only a comment", "", "1.", ".5 + 2e3", "é = '🐍'"]) {
  check(H.tokens(src).map((t) => t[1]).join("") === src, "no text is lost for " + JSON.stringify(src));
}
const box = w.document.createElement("pre");
H.render(box, 'if x == "a":\n    print(1)');
check(box.textContent === 'if x == "a":\n    print(1)' && box.querySelector(".tk-kw") && box.querySelector(".tk-str"), "render writes the same text with colored spans");
console.log(n + " checks passed");
