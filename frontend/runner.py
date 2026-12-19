"""PyStep sandbox: runs a learner's program and grades practice tasks.

This one file runs in the browser (Pyodide, started by runner.js) and in the tests (plain CPython),
so a lesson check gives the same answer in both places.
"""
import ast
import builtins
import contextlib
import difflib
import io
import json
import os
import random
import sys
import tempfile

FILE = "<your code>"
CURLY = {"\u201c": '"', "\u201d": '"', "\u2018": "'", "\u2019": "'"}
OUTPUT_LIMIT = 20000  # characters a program may print before we stop it


class NeedInput(BaseException):
    """input() was called but no typed answer is left. BaseException, so `except Exception` cannot hide it."""


class OutputLimit(BaseException):
    pass


class _Out:
    def __init__(self, write=None):
        self.parts, self.size, self.write_cb = [], 0, write

    def write(self, s):
        if s:
            self.size += len(s)
            if self.size > OUTPUT_LIMIT:
                raise OutputLimit()
            self.parts.append(s)
            if self.write_cb:
                self.write_cb(s)
        return len(s)

    def flush(self):
        pass


def _hint(e, ns):
    kind, msg = type(e).__name__, (getattr(e, "msg", None) or str(e))
    if isinstance(e, IndentationError):
        if "expected an indented block" in msg:
            return "The line after a colon : needs 4 spaces at the start."
        if "unexpected indent" in msg:
            return "This line has extra spaces at the start. Remove them."
        return "The spaces at the start of this line do not line up with the lines above."
    if isinstance(e, SyntaxError):
        if "unterminated" in msg:
            return "A piece of text is missing its closing quote. Every opening quote needs a matching closing one."
        if "never closed" in msg or "unmatched" in msg or "does not match" in msg:
            return "A bracket is opened but not closed (or closed twice). Count your ( ) [ ] { }."
        if "expected ':'" in msg:
            return "Lines that start with if, else, for, while or def must end with a colon :"
        if "invalid character" in msg:
            return "A strange character got in. Use plain quotes \"like this\" and no fancy symbols."
        if "'=='" in msg:
            return "To ask \"are these the same?\" use two equal signs ==. One = puts something in a box."
        if "comma" in msg:
            return "Maybe a comma is missing between two things."
        return "Python could not understand this line. Look for a missing quote, bracket, colon or comma."
    if kind == "NameError":
        name = msg.split("'")[1] if "'" in msg else ""
        close = difflib.get_close_matches(name, [k for k in ns if not k.startswith("__")] + dir(builtins), 1, 0.6)
        tip = " Did you mean '" + close[0] + "'?" if close else ""
        return ("Python does not know the word '" + name + "'." + tip
                + " Check the spelling, and make sure the box was created before you use it.")
    if kind == "TypeError":
        if "concatenate" in msg or "unsupported operand" in msg:
            return "You cannot mix text and numbers with +. Use str( ) to turn a number into text, or int( ) to turn text into a number."
        return "Two things of different kinds were mixed in a way Python cannot do. Check what is inside each box."
    if kind == "ValueError":
        if "invalid literal" in msg:
            return "int( ) only works on digits like \"42\". Letters or an empty answer will not work."
        return "The value is the right kind of thing but not a value Python can use here."
    if kind == "ZeroDivisionError":
        return "You cannot divide by zero. Check the number after the /."
    if kind == "IndexError":
        return "That pocket number does not exist. Counting starts at 0, so a list of 3 has pockets 0, 1 and 2."
    if kind == "KeyError":
        return "That key is not in the dictionary. Check the spelling and the quotes."
    if kind == "AttributeError":
        return "That thing does not know that action. Check the spelling after the dot."
    return "Read the last line of the message. It names the problem."


def _explain(e, src, ns):
    line = None
    if isinstance(e, SyntaxError):
        line = e.lineno
    else:
        tb = e.__traceback__
        while tb:
            if tb.tb_frame.f_code.co_filename == FILE:
                line = tb.tb_lineno
            tb = tb.tb_next
    lines = src.splitlines()
    code = lines[line - 1].strip() if line and 0 < line <= len(lines) else ""
    msg = getattr(e, "msg", None) if isinstance(e, SyntaxError) else str(e)
    return {"kind": type(e).__name__, "message": msg or "", "line": line, "code": code, "hint": _hint(e, ns)}


def _make_input(inputs, out):
    queue, pos = list(inputs), [0]

    def fake_input(prompt=""):
        out.write(str(prompt))
        if pos[0] >= len(queue):
            raise NeedInput()
        answer = str(queue[pos[0]])
        pos[0] += 1
        out.write(answer + "\n")
        return answer

    return fake_input


def _read_files(folder):
    """The text files a program wrote in its own folder, so a lesson check can look at them."""
    found = {}
    for name in sorted(os.listdir(folder))[:10]:
        path = os.path.join(folder, name)
        if os.path.isfile(path):
            with open(path, encoding="utf-8", errors="replace") as f:
                found[name] = f.read(OUTPUT_LIMIT)
    return found


def run(src, inputs=(), seed=1, write=None):
    """Run src with the typed answers in `inputs`. If the program asks for one more, needs_input is True
    and the caller runs it again with the new answer added (the program starts over each time)."""
    out, ns, err, need, note, code, files = _Out(write), {"__name__": "__main__"}, None, False, None, None, {}
    try:
        code = compile(src, FILE, "exec")
    except SyntaxError as e:
        fixed = "".join(CURLY.get(ch, ch) for ch in src)
        if fixed != src:
            try:
                code, src, note = compile(fixed, FILE, "exec"), fixed, "I changed curly quotes to plain quotes for you."
            except SyntaxError:
                pass
        if code is None:
            err = _explain(e, src, ns)
    if code is not None:
        old_out, old_input, old_cwd = sys.stdout, builtins.input, os.getcwd()
        sys.stdout, builtins.input = out, _make_input(inputs, out)
        random.seed(seed)
        with tempfile.TemporaryDirectory() as folder:  # files a program writes live here and vanish afterwards
            os.chdir(folder)
            try:
                exec(code, ns)
            except NeedInput:
                need = True
            except SystemExit:
                pass
            except OutputLimit:
                err = {"kind": "TooMuchOutput", "message": "The program printed a huge amount of text.", "line": None, "code": "",
                       "hint": "Does a loop never stop? Something inside the loop must change so the question becomes False."}
            except BaseException as e:  # noqa: BLE001 - every error is shown to the learner
                err = _explain(e, src, ns)
            finally:
                sys.stdout, builtins.input = old_out, old_input
                try:
                    files = _read_files(folder)
                finally:
                    os.chdir(old_cwd)
    return {"out": "".join(out.parts), "ns": ns, "error": err, "needs_input": need, "note": note, "src": src, "files": files}


def _capture(fn, *args):
    """Call a learner's function and return what it printed (used by lesson checks)."""
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        fn(*args)
    return buf.getvalue()


def _source_tools(src):
    """Helpers for lesson checks that look at how the program is written, not only what it prints.
    They read the syntax tree, so a word inside a comment or a string does not count."""
    try:
        tree = ast.parse(src)
    except SyntaxError:
        tree = None
    nodes = list(ast.walk(tree)) if tree else []

    def uses(*kinds):
        """True when every named kind of syntax appears, for example uses('For', 'If') or uses('Mult')."""
        return all(any(type(n).__name__ == k for n in nodes) for k in kinds)

    def calls(name):
        """True when the program calls a function or method with this name."""
        for n in nodes:
            if isinstance(n, ast.Call):
                f = n.func
                if (isinstance(f, ast.Name) and f.id == name) or (isinstance(f, ast.Attribute) and f.attr == name):
                    return True
        return False

    def count(kind):
        return sum(type(n).__name__ == kind for n in nodes)

    consts = [n.value for n in nodes if isinstance(n, ast.Constant)]
    return {"uses": uses, "calls": calls, "count": count, "consts": consts}


def grade(src, practice, seed=1):
    """Run src once for each list of typed answers in practice['runs'], then test the lesson's checks."""
    for inputs in practice.get("runs") or [[]]:
        r = run(src, inputs, seed)
        if r["error"] and not practice.get("allow_error"):
            return {"ok": False, "tell": "Your program stopped with an error, so I could not check it yet. Fix the error first.",
                    "error": r["error"], "out": r["out"]}
        env = {"__builtins__": builtins, "src": r["src"], "out": r["out"], "lines": r["out"].strip().splitlines(),
               "ns": r["ns"], "files": r["files"], "err": r["error"], "inputs": list(inputs),
               "needs_more": r["needs_input"], "capture": _capture}
        env.update(_source_tools(r["src"]))
        for c in practice.get("checks", []):
            try:
                ok = bool(eval(c["test"], dict(env)))
            except Exception:  # a check that cannot run counts as not passed
                ok = False
            if not ok:
                return {"ok": False, "tell": c["tell"], "error": None, "out": r["out"]}
    return {"ok": True, "tell": "", "error": None, "out": ""}


def handle(req_json, write=None):
    """Entry point for the browser worker: JSON in, JSON out. `write` receives printed text as it appears."""
    req = json.loads(req_json)
    if req["mode"] == "grade":
        res = grade(req["src"], req["practice"], req.get("seed", 1))
    else:
        r = run(req["src"], req.get("inputs", []), req.get("seed", 1), write)
        res = {"error": r["error"], "needs_input": r["needs_input"], "note": r["note"]}
    return json.dumps(res)
