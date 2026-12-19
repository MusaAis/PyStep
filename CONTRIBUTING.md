# Contributing to PyStep

Thank you for helping people learn Python. The best contributions are small and clear.

## Set up

```
git clone https://github.com/musaais/pystep && cd pystep/backend
python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
SERVE_FRONTEND=1 .venv/bin/uvicorn app.main:app
```

Open `http://127.0.0.1:8000`. For the browser tests: `cd tests/frontend && npm ci && npm test`.

## Before you open a pull request

Run all of these. CI runs the same ones.

```
.venv/bin/ruff check ..            # from backend/
.venv/bin/pytest -q                # from backend/
python3 ../scripts/verify_lessons.py
cd ../tests/frontend && npm test
```

## Good first changes

- A new quiz question for an existing lesson (keep the right answers in different positions, and do not make the right answer always the longest).
- A new bug in `backend/app/bugs.json`. A bug needs a check on how the code is written, so printing the answer does not pass.
- A clearer hint for an error message in `frontend/runner.py`.
- A translation of a lesson (open an issue first so we agree on the file layout).

The format of lessons, tasks and bugs is in [docs/lessons.md](docs/lessons.md).

## Rules

- Write for a beginner. Short words, one idea at a time, an everyday picture first and the code second.
- Every task needs tests: its solution passes, its starter fails, and a program that only prints the expected text fails.
- Keep the page working without a framework and without a build step.
- Do not add tracking or anything that stores personal data. See [docs/security.md](docs/security.md).
- Keep notes about how a change was made out of the code, the tests, file names and comments. Describe what the code does.

## Commits

One change per commit, with the tests passing in each one. A short first line in the present tense, for example `Add a bug about missing colons`.
