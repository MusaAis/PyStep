<p align="center"><img src="assets/logo.svg" width="360" alt="PyStep"></p>

<p align="center"><strong>Learn Python one plain-English step at a time.</strong></p>

<p align="center">
<a href="https://github.com/MusaAis/PyStep/actions/workflows/ci.yml"><img src="https://github.com/MusaAis/PyStep/actions/workflows/ci.yml/badge.svg" alt="tests"></a>
<img src="https://img.shields.io/badge/python-3.12-3776ab" alt="Python 3.12">
<img src="https://img.shields.io/badge/license-MIT-green" alt="MIT license">
</p>

PyStep is a web course that teaches Python from zero with short stories, a code editor that runs in the browser, and quizzes.
Each lesson explains one idea with an everyday comparison, so a beginner can understand it and remember it.

**Demo:** [pystep-one.vercel.app](https://pystep-one.vercel.app)

## Why it matters

- Many beginners stop when an explanation assumes knowledge they do not have yet.
- Every lesson uses one everyday comparison, such as a variable as a labeled box.
- Every example shows the code and the exact output it prints, and the learner can change it and run it.
- Every lesson has a Your turn task. The learner types code, runs it, answers `input()` questions in the page, and presses Check my work.
- Every lesson ends with a one-line rule to memorize.
- A wrong quiz answer starts a cooldown that sends the learner back to read the lesson. Each lesson has three questions, and a daily review brings old ones back.
- A Bug hunt page gives broken programs to fix, which is what programmers do all day.
- Tasks check how the code is written, so typing the expected output into `print()` does not pass.
- After the first visit the course opens without internet, and progress can be saved to a file and loaded on another device.

Details: [docs/lessons.md](docs/lessons.md)

## Lessons

| # | Lesson | Comparison |
|---|--------|------------|
| 1 | `print()` | a parrot that repeats what it is told |
| 2 | Variables | a box with a name sticker |
| 3 | Numbers and math | a calculator |
| 4 | Strings | beads on a string |
| 5 | `input()` | a computer that asks and listens |
| 6 | `if` and `else` | a traffic light |
| 7 | Lists | a backpack with numbered pockets |
| 8 | Dictionaries | a phone contact list |
| 9 | `for` loops | brushing teeth: the same stroke again |
| 10 | `while` loops | stirring soup until it is hot |
| 11 | Functions | a spell you invent and cast by name |
| 12 | Errors | a friend saying which line confuses them |
| 13 | Mini project | a number-guessing game that combines the basics |
| 14 | Files | a notebook you keep on a shelf |
| 15 | Classes | a cookie cutter |
| 16 | Modules | a borrowed toolbox |
| 17 | Mini project 2 | a contact book built from a dictionary, functions and a loop |

## How it works

<p align="center"><img src="assets/architecture.svg" alt="Browser to Vercel to nginx to FastAPI to the lessons file"></p>

- The frontend is static HTML, CSS and JavaScript hosted on Vercel.
- Learner code runs in the learner's browser with Pyodide in a Web Worker. Nothing a learner types reaches the server.
- Vercel forwards requests under `/api` to the API server, so the browser talks to one site.
- nginx on an Oracle Cloud Ubuntu server terminates HTTPS and passes requests to FastAPI.
- FastAPI returns the lessons, their practice tasks and the bug hunt from JSON files and stores nothing.
- Progress is saved in the learner's browser local storage.

Details: [docs/index.md](docs/index.md)

## Technology

| Layer | Choice | Version |
|-------|--------|---------|
| Language | Python | 3.12 |
| API | FastAPI, uvicorn | 0.168, 0.58 |
| Frontend | HTML, CSS, JavaScript, no framework | n/a |
| Python in the browser | Pyodide | 0.27.7 |
| Server | nginx, certbot, systemd | Ubuntu packages |
| Hosting | Vercel, Oracle Cloud, DuckDNS | n/a |
| Tests and lint | pytest, jsdom, ruff, GitHub Actions | 9.2, 26.1, 0.17, n/a |

## Quick start

1. Clone and run the app. No account is needed.

   ```
   git clone https://github.com/MusaAis/PyStep.git && cd PyStep/backend
   python3 -m venv .venv && .venv/bin/pip install -r requirements.lock
   SERVE_FRONTEND=1 .venv/bin/uvicorn app.main:app
   ```

   Open `http://127.0.0.1:8000` and see 17 lesson tiles.

2. Run the checks: `.venv/bin/pip install -r requirements-dev.txt && .venv/bin/pytest -q`.
   Every test passes.
3. Run `python3 ../scripts/verify_lessons.py` from `backend/`. See `17 of 17 lesson examples match`.

## Security model

- The API is read-only. It answers GET requests and stores nothing.
- The system has no accounts, passwords or personal data.
- nginx serves HTTPS with a Let's Encrypt certificate and limits each address to 10 requests per second.
- The page sends a content security policy that blocks scripts from other origins. Learner code runs only inside a Web Worker in the learner's own browser.
- Browser origins that are not on the allow list receive no cross-origin permission.
- The service runs under systemd with no new privileges, a read-only view of the disk and no extra capabilities, and restarts after a failure.
- `python scripts/check_deploy.py <address>` tests a running server for these properties.

Scope and limits: [docs/security.md](docs/security.md)

## Roadmap

Next: a printable completion certificate, predict-the-output and order-the-lines exercises, self-hosted Python and an installable app.
Later: optional accounts, classroom mode with a teacher dashboard, Hausa and other languages, and more lessons.
Big ideas: a lesson authoring tool, learning tracks and an offline classroom pack.

Full list: [docs/roadmap.md](docs/roadmap.md)

Deploying the server: [docs/deploy.md](docs/deploy.md). Contributing: [CONTRIBUTING.md](CONTRIBUTING.md).

## License and model

PyStep is released under the [MIT license](LICENSE). It is free to use and has no ads, payments or tracking.

## Author

Built by [Musa Ali](https://musaali.vercel.app) · [@Musa_Ais](https://x.com/Musa_Ais) on X
