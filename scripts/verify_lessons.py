"""Run every lesson example with the local Python and compare it with the output shown in the lesson."""
import json
import subprocess
import sys
import tempfile
from pathlib import Path

LESSONS = json.loads((Path(__file__).parent.parent / "backend/app/lessons.json").read_text(encoding="utf-8"))
STDIN = {"input": "Maya\n", "project": "4\n7\n"}
LAST_LINE_ONLY = {"errors"}  # the traceback path differs per machine, so compare the final line


def run(code: str, stdin: str = "") -> subprocess.CompletedProcess:
    with tempfile.TemporaryDirectory() as folder:  # lessons that write files must not leave them in the project
        return subprocess.run([sys.executable, "-c", code], input=stdin, capture_output=True, text=True, timeout=10, cwd=folder)


def main() -> int:
    failed = 0
    for ls in LESSONS:
        r = run(ls["code"], STDIN.get(ls["id"], ""))
        shown = ls["output"].strip()
        if ls["id"] in LAST_LINE_ONLY:
            ok = r.stderr.strip().splitlines()[-1] == shown.splitlines()[-1]
        elif ls["id"] in STDIN:
            # lessons with input() show typed text inline, so compare the program's own printed lines
            ok = all(line.strip() in r.stdout for line in shown.splitlines() if "(you type" not in line and "Guess" not in line)
        else:
            ok = r.stdout.strip() == shown
        print(("ok   " if ok else "FAIL ") + ls["id"])
        failed += not ok
    print(f"{len(LESSONS) - failed} of {len(LESSONS)} lesson examples match")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
