# Lessons

## Lesson structure

Every lesson has the same parts, in this order.

1. Story: one everyday comparison for the idea.
2. Code: a short example the learner can edit and run.
3. Output: the exact text the example prints.
4. Remember: a one-line rule.
5. Your turn: a small task. The learner types code in a built-in editor, runs it, and presses Check my work.
6. Quiz: three multiple-choice questions, one after another, each with an explanation of the right answer.

## File format

Lessons live in `backend/app/lessons.json`. The file is a list of objects with these fields.

| Field | Type | Meaning |
|-------|------|---------|
| `id` | string | Unique short name. The browser stores it in progress data. |
| `emoji`, `title` | string | Tile and heading. |
| `story`, `remember`, `challenge` | string | Plain text. |
| `code`, `output` | string | Example and the text it prints. |
| `quiz` | list | Three or more questions. The lesson counts as done when the learner answers the last one. |
| `quiz[].question` | string | Question text. |
| `quiz[].options` | list of strings | Two or more different answers. |
| `quiz[].answer` | integer | Index of the right option in `options`. Spread the right answers over different positions. |
| `quiz[].success` | string | Message shown after the right answer. |
| `review` | list (optional) | Extra questions with the same fields as `quiz`. The lesson page never shows them. Only the daily review asks them, once the lesson is finished, so the review stays fresh. |

The server checks the file at startup. It stops if an `id` repeats, if a question has fewer than two options or repeats an option, or if `answer` is out of range.
The browser shuffles the options for each learner.

## Practice file

Every lesson has an entry with the same `id` in `backend/app/practice.json`. The server merges it into the lesson as `practice`.

| Field | Type | Meaning |
|-------|------|---------|
| `starter` | string | Code the editor starts with. It must not pass the checks. |
| `checks` | list | Each item has `test` (a Python expression) and `tell` (the message shown when the test is false). Checks run in order and the first failure is shown. |
| `runs` | list of lists | Optional. Each inner list holds the typed answers for one run of the program. The default is one run with no answers. |
| `allow_error` | boolean | Optional. Set it when the task is to cause an error. Checks can then read `err`. |
| `hint`, `solution` | string | Shown by the Hint and Show an answer buttons. |

A `test` can use these names: `src` (the code), `out` (everything printed), `lines` (the printed lines), `ns` (the program's variables), `err` (the error, or `None`), `inputs`, `needs_more` (the program asked for more answers than `runs` gave) and `files` (a dictionary of the text files the program wrote, by name) and `capture(fn, *args)` (what a function printed).

Checks can also look at how the program is written. These helpers read the syntax tree, so a word in a comment or a string does not count:

| Helper | Meaning |
|--------|---------|
| `uses('For', 'If')` | Every named kind of syntax appears. Kinds are Python `ast` names such as `While`, `FunctionDef`, `Assign`, `Add`, `Mult`. |
| `calls('input')` | The program calls a function or method with that name. |
| `count('Call')` | How many times a kind of syntax appears. |
| `consts` | List of the plain values written in the code (`' ' in consts`). |

A task about an idea should check the idea, not only the printed text. The tests run a program that prints the expected lines with `print()` and require it to fail.

The server stops at startup if a lesson has no practice entry or a check lacks `test` or `tell`. The tests run every `solution` (it must pass) and every `starter` (it must fail).

## Add a lesson

1. Copy an existing object in `lessons.json` and give it a new `id`.
2. Add a practice entry with the same `id` in `practice.json`.
3. Run `python3 scripts/verify_lessons.py`. It runs each example and compares it with `output`.
4. Run `cd backend && .venv/bin/pytest -q`. It checks the practice entry.
5. Add a line to `CHANGELOG.md`.

## Bug hunt

`backend/app/bugs.json` holds broken programs the learner must fix. The API serves them at `/api/bugs`, and the home page shows a Bug hunt button when the list is not empty.

| Field | Meaning |
|-------|---------|
| `id`, `title` | Unique short name and the tile title. |
| `goal` | One line that says what the fixed program must do. |
| `practice` | Same fields as a lesson's practice entry: `starter` (the broken code), `checks`, `hint`, `solution`, and optional `runs`. |

The tests run every `solution` (it must pass), every `starter` (it must fail), and a program that only prints the expected text (it must fail, so every bug needs a check on how the code is written).

## Python in the browser

The editor runs Python in the learner's own browser with Pyodide, inside a Web Worker (`frontend/runner.js`). `frontend/runner.py` holds the logic and also runs in the tests.

- Python downloads from jsDelivr (a few MB). The page starts the download in the background when it has loaded, unless the phone asks to save data or the connection is very slow. A failed download is tried three times, and the next press of Run starts it again.
- A service worker (`frontend/sw.js`) saves the page files, the lessons and the Python files after the first visit, so the lessons and the editor open without a connection. Change `VERSION` in `sw.js` when a page file changes.
- `input()` asks its question under the code. The program runs again from the start with each new answer added, so a program that prints random numbers uses a fixed seed.
- A program that runs for more than 5 seconds is stopped and the worker restarts. A program that prints more than 20000 characters is stopped.
- Every run happens in its own empty temporary folder. Files a program writes can be read by lesson checks through `files`, and vanish after the run.
- Error messages name the line and add a plain-English hint.

## Code colors

`frontend/highlight.js` cuts code into keywords, built-in functions, strings, numbers and comments. The editor draws the colors in a `pre` behind a textarea with see-through text, so typing, selecting and the phone keyboard work as in a plain textarea. If the file does not load, the editor falls back to a plain textarea.

## Progress file

The home page can save progress as `pystep-progress.json` and load it again (`frontend/progress.js`). The file holds finished lessons, coding badges and the review streak. Loading checks every value, ignores lessons that do not exist, and only adds to what is already saved.

## Daily review

The Review button on the home page asks three random questions from lessons the learner has finished. Finishing a review on consecutive days builds a streak, saved in the browser.

## Quiz cooldown

After a wrong answer the options lock and a countdown appears. The page scrolls to the Remember box and highlights it.
The wrong option stays crossed out. The lock lasts 5, 8, 12, then 15 seconds for later mistakes.
Change the values in `COOLDOWNS` in `frontend/app.js`.

## Checks

| Command | Result |
|---------|--------|
| `cd backend && .venv/bin/pytest -q` | API tests, sandbox tests, and every practice task |
| `python3 scripts/verify_lessons.py` | Every lesson example matches its shown output |
| `cd tests/frontend && npm install && npm test` | Quiz flow, editor, input(), errors, checker and time limit in a simulated browser (needs `python3`) |
