import re
from pathlib import Path

from app.main import LESSONS

README = (Path(__file__).resolve().parents[2] / "README.md").read_text(encoding="utf-8")


def test_readme_counts_match_the_lessons():
    n = len(LESSONS)
    assert f"see {n} lesson tiles" in README
    assert f"{n} of {n} lesson examples match" in README


def test_every_lesson_is_in_the_readme_table():
    rows = re.findall(r"^\| (\d+) \|", README, re.M)
    assert [int(r) for r in rows if int(r) <= len(LESSONS)][: len(LESSONS)] == list(range(1, len(LESSONS) + 1))
