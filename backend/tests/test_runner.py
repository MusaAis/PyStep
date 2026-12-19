"""The browser sandbox (frontend/runner.py) run under plain CPython, plus every lesson's practice task."""
import importlib.util
import json
from pathlib import Path

import pytest

ROOT = Path(__file__).parent.parent.parent
spec = importlib.util.spec_from_file_location("pystep_runner", ROOT / "frontend/runner.py")
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)

LESSONS = json.loads((ROOT / "backend/app/lessons.json").read_text(encoding="utf-8"))
PRACTICE = json.loads((ROOT / "backend/app/practice.json").read_text(encoding="utf-8"))
IDS = [ls["id"] for ls in LESSONS]


def test_run_prints_and_streams():
    seen = []
    r = runner.run('print("a")\nprint("b")', write=seen.append)
    assert r["out"] == "a\nb\n" and "".join(seen) == r["out"] and r["error"] is None


def test_input_asks_then_replays_with_the_answer():
    src = 'name = input("Name? ")\nprint("Hi " + name)'
    first = runner.run(src)
    assert first["needs_input"] and first["out"] == "Name? "
    second = runner.run(src, ["Maya"])
    assert not second["needs_input"] and second["out"] == "Name? Maya\nHi Maya\n"


def test_except_exception_cannot_hide_the_input_request():
    r = runner.run('try:\n    input("x")\nexcept Exception:\n    print("hidden")')
    assert r["needs_input"] and "hidden" not in r["out"]


def test_name_error_is_explained_with_line_and_suggestion():
    e = runner.run('name = "Sam"\nprint(nme)')["error"]
    assert e["kind"] == "NameError" and e["line"] == 2 and e["code"] == "print(nme)" and "'name'" in e["hint"]


def test_syntax_and_indent_errors_have_plain_hints():
    assert "quote" in runner.run('print("hi)')["error"]["hint"]
    assert "colon" in runner.run("if 1 == 1\n    print(1)")["error"]["hint"]
    assert "4 spaces" in runner.run("if True:\nprint(1)")["error"]["hint"]


def test_curly_quotes_are_fixed():
    r = runner.run("print(\u201chi\u201d)")
    assert r["error"] is None and r["out"] == "hi\n" and r["note"]


def test_runaway_output_is_stopped():
    assert runner.run('while True:\n    print("x")')["error"]["kind"] == "TooMuchOutput"


def test_programs_cannot_leave_stdout_redirected():
    import sys
    before = sys.stdout
    runner.run("raise ValueError('x')")
    assert sys.stdout is before


def test_handle_round_trip():
    res = json.loads(runner.handle(json.dumps({"mode": "run", "src": "print(1)"})))
    assert res["error"] is None and not res["needs_input"]


def test_every_lesson_has_a_practice_task():
    assert set(PRACTICE) == set(IDS)


@pytest.mark.parametrize("lesson_id", IDS)
def test_solution_passes_and_starter_does_not(lesson_id):
    p = PRACTICE[lesson_id]
    good = runner.grade(p["solution"], p)
    assert good["ok"], f"{lesson_id}: solution failed: {good}"
    bad = runner.grade(p["starter"], p)
    assert not bad["ok"], f"{lesson_id}: the unchanged starter must not pass"
    assert bad["tell"], f"{lesson_id}: a failed check needs a message"


def test_grade_reports_the_first_failed_check():
    p = PRACTICE["variables"]
    assert "pet" in runner.grade("x = 1", p)["tell"]
    assert "print(pet)" in runner.grade('pet = "cat"', p)["tell"]


def test_grade_stops_on_error_before_checking():
    g = runner.grade("print(oops)", PRACTICE["print"])
    assert not g["ok"] and g["error"]["kind"] == "NameError"
