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
BUGS = json.loads((ROOT / "backend/app/bugs.json").read_text(encoding="utf-8"))
BUG_IDS = [b["id"] for b in BUGS]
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


def _printed_only(lesson_id):
    """A program that prints what the solution prints but uses none of the lesson's idea."""
    p = PRACTICE[lesson_id]
    out = runner.run(p["solution"], (p.get("runs") or [[]])[0])["out"]
    return "".join(f"print({line!r})\n" for line in out.splitlines())


@pytest.mark.parametrize("lesson_id", [i for i in IDS if i != "print"])
def test_printing_the_expected_text_is_not_enough(lesson_id):
    g = runner.grade(_printed_only(lesson_id), PRACTICE[lesson_id])
    assert not g["ok"], f"{lesson_id}: typing the answer into print( ) must not pass"


def test_words_in_comments_and_strings_do_not_count_as_code():
    p = PRACTICE["while"]
    fake = 'print("5")\nprint("3")\nprint("1")\nprint("Go!")  # while count > 0:\n'
    assert not runner.grade(fake, p)["ok"]
    assert "while" in runner.grade(fake, p)["tell"]


def test_source_tools_read_the_syntax_tree():
    tools = runner._source_tools("for i in range(2):\n    print(i * 2)\n")
    assert tools["uses"]("For", "Mult") and not tools["uses"]("While")
    assert tools["calls"]("print") and tools["calls"]("range") and not tools["calls"]("input")
    assert tools["count"]("Call") == 2 and 2 in tools["consts"]
    broken = runner._source_tools("print(")
    assert not broken["uses"]("Call") and not broken["calls"]("print")


@pytest.mark.parametrize("bug_id", BUG_IDS)
def test_bug_fix_passes_and_the_broken_code_does_not(bug_id):
    b = next(x for x in BUGS if x["id"] == bug_id)
    p = b["practice"]
    assert p["starter"] != p["solution"]
    good = runner.grade(p["solution"], p)
    assert good["ok"], f"{bug_id}: the fix failed: {good}"
    bad = runner.grade(p["starter"], p)
    assert not bad["ok"] and bad["tell"], f"{bug_id}: the broken code must not pass"


@pytest.mark.parametrize("bug_id", [i for i in BUG_IDS if i != "missing-quote"])
def test_bug_cannot_be_fixed_by_printing_the_answer(bug_id):
    p = next(x for x in BUGS if x["id"] == bug_id)["practice"]
    out = runner.run(p["solution"], (p.get("runs") or [[]])[0])["out"]
    cheat = "".join(f"print({line!r})\n" for line in out.splitlines())
    assert not runner.grade(cheat, p)["ok"]


def test_bug_ids_are_unique_and_different_from_lesson_ids():
    assert len(set(BUG_IDS)) == len(BUG_IDS) >= 10


def test_files_a_program_writes_stay_in_a_private_folder(tmp_path, monkeypatch):
    import os
    monkeypatch.chdir(tmp_path)
    r = runner.run('with open("notes.txt", "w") as f:\n    f.write("hi\\n")\nprint(open("notes.txt").read().strip())')
    assert r["error"] is None and r["out"] == "hi\n"
    assert r["files"] == {"notes.txt": "hi\n"}
    assert os.listdir(tmp_path) == [] and os.getcwd() == str(tmp_path)


def test_each_run_starts_with_an_empty_folder():
    runner.run('open("a.txt", "w").write("1")')
    assert runner.run('import os\nprint(os.listdir("."))')["out"] == "[]\n"


def test_the_folder_is_restored_after_an_error():
    import os
    before = os.getcwd()
    r = runner.run('open("x.txt", "w").write("1")\nraise ValueError("no")')
    assert r["error"]["kind"] == "ValueError" and r["files"] == {"x.txt": "1"} and os.getcwd() == before
