# Lessons

## Lesson structure

Every lesson has the same parts, in this order.

1. Story: one everyday comparison for the idea.
2. Code: a short example.
3. Output: the exact text the example prints.
4. Remember: a one-line rule.
5. Your turn: a small task for the learner to try in a Python editor.
6. Quiz: one multiple-choice question with an explanation of the right answer.

## File format

Lessons live in `backend/app/lessons.json`. The file is a list of objects with these fields.

| Field | Type | Meaning |
|-------|------|---------|
| `id` | string | Unique short name. The browser stores it in progress data. |
| `emoji`, `title` | string | Tile and heading. |
| `story`, `remember`, `challenge` | string | Plain text. |
| `code`, `output` | string | Example and the text it prints. |
| `quiz.question` | string | Question text. |
| `quiz.options` | list of strings | Two or more answers. |
| `quiz.answer` | integer | Index of the right option in `options`. |
| `quiz.success` | string | Message shown after the right answer. |

The server checks the file at startup. It stops if an `id` repeats, if `options` has fewer than two entries, or if `answer` is out of range.
The browser shuffles the options for each learner.

## Add a lesson

1. Copy an existing object in `lessons.json` and give it a new `id`.
2. Run `python3 scripts/verify_lessons.py`. It runs each example and compares it with `output`.
3. Add a line to `CHANGELOG.md`.

## Quiz cooldown

After a wrong answer the options lock and a countdown appears. The page scrolls to the Remember box and highlights it.
The wrong option stays crossed out. The lock lasts 5, 8, 12, then 15 seconds for later mistakes.
Change the values in `COOLDOWNS` in `frontend/app.js`.

## Checks

| Command | Result |
|---------|--------|
| `cd backend && .venv/bin/pytest -q` | API tests |
| `python3 scripts/verify_lessons.py` | Every lesson example matches its shown output |
| `cd tests/frontend && npm install && npm test` | Quiz flow in a simulated browser |
