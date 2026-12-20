# Changelog

## Unreleased

- Ten more quiz questions that only the daily review asks (`review` in `lessons.json`), so the review stays fresh without making lessons longer.
- Roadmap in `docs/roadmap.md` (printable certificate, accounts, classroom mode, languages and more).
- Contribution guide, issue and pull request templates, and `ruff` in CI.
- Deployment: stricter systemd options, nginx with http to https redirect and HSTS (`nginx.https.conf`), exact dependency versions (`requirements.lock`), a step-by-step guide (`docs/deploy.md`) and `scripts/check_deploy.py` that tests a running server.
- `ruff` lint settings (`ruff.toml`).
- Four new lessons: files, classes, modules and a second mini project (a contact book). Each has a story, a runnable example, a checked task and three quiz questions.
- Programs run in a private temporary folder, so lessons can write and read files safely. Lesson checks can read what was written through `files`.
- Bug hunt: 11 broken programs to fix, each with Run, hints, a checker and an answer. Fixed bugs are saved and included in the progress file.
- New `/api/bugs` route and `backend/app/bugs.json`.
- Save my progress and Load progress buttons: a small JSON file moves stars, coding badges and the review streak to another device. Typed drafts are not included, and loading only adds.
- Syntax colors in every code editor and in shown answers.
- Offline use: a service worker saves the page, the lessons and Python after the first visit.
- Python starts loading in the background (not on data saver or very slow connections), retries three times, and recovers after a failed start instead of leaving Run stuck.
- Every page has an address (`#/lesson/loops`, `#/playground`, `#/review`), so refresh, back and shared links work.
- Every lesson has three quiz questions, and the right answers sit in different positions.
- Daily review page with three questions from finished lessons and a day streak.
- Lesson checks can read the program's syntax tree (`uses`, `calls`, `count`, `consts`), so printing the expected text no longer passes a task about loops, functions or input.
- Tests that print each solution's output without using the idea and require a fail.
- `.gitignore` skips zip archives.

## 0.2.0 - 2026-12-19

- Code editor in every lesson: change the example and press Run to see the output.
- Your turn tasks with a Python editor, quick keys for phones, Check my work, hints and an answer after two tries.
- `input()` works in the page: the program asks its question and waits for the learner to type.
- Error messages name the line and explain the problem in plain English.
- Playground page for free coding.
- A program that never ends is stopped after 5 seconds and the page keeps working.
- Python runs in the browser with Pyodide in a Web Worker. Learner code never reaches the server.
- New `backend/app/practice.json` with one task per lesson, merged into the lessons by the API.
- Content security policy now applies to the page, and a separate one to `runner.js`.
- Tests: sandbox tests, every practice solution passes and every starter fails, editor flow in a simulated browser.

## 0.1.0 - 2026-12-19

- 13 lessons with a story, code, output, memory rule and quiz.
- Quiz cooldown that sends the learner back to read after a wrong answer.
- FastAPI service with `/api/lessons` and `/healthz`.
- Static frontend with progress saved in the browser.
- Deployment files for nginx and systemd.
- Checks: API tests, lesson example runner, simulated browser test.
