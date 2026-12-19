# Roadmap

PyStep is for adults starting from zero and for school classes. The plan below follows that. Items are ordered by how soon they are worth doing. Each one says what the learner or teacher gets.

## Done

- Runnable editor with plain-English errors, checked tasks and quizzes
- Tasks that check how the code is written, so printing the answer does not pass
- Three quiz questions per lesson and a daily review with a day streak
- Page addresses, offline use, background loading of Python and syntax colors
- Save and load progress as a file
- Bug hunt: broken programs to fix
- Lessons on files, classes, modules and a second mini project

## Next

| Feature | What it gives people |
|---------|----------------------|
| **Printable certificate** | When a learner finishes all lessons (and optionally the bug hunt), a certificate page opens with their name, the date and a list of what they learned. It has print styles, so Print or Save as PDF gives one clean A4 or Letter page. The name is typed on the page and stays on the device. |
| **Many more bugs and quiz questions** | A bigger practice pool so the daily review stays fresh for weeks. |
| **Predict the output** exercises | Show code and ask what it prints before running it. Trains reading code, which beginners skip. |
| **Order the lines** exercises | Drag shuffled lines into the right order. A gentle step before writing code from nothing. |
| **Hint ladder** | Three hints per task, from a nudge to the full answer, so learners are not stuck and still think. |
| **Self-hosted Python** | Serve Pyodide from the site instead of a public CDN, with a progress bar. One less outside dependency, and faster in places where the CDN is slow. |
| **Install as an app** | A web app manifest so the course installs to a phone home screen and works offline like an app. |
| **Accessibility pass** | Screen reader and keyboard review, larger text option, a dyslexia-friendly font choice, automated checks in CI. |
| **UI text in language files** | Move the buttons and messages out of the code so a language can be added without touching the logic. This is the first step for translations. |

## Later

| Feature | What it gives people |
|---------|----------------------|
| **Accounts** (optional) | Sign in to keep progress across devices without moving files by hand. Needs a small database, email or social login, and a privacy page. Everything works without an account. |
| **Classroom mode** | A teacher makes a class and gets a code. Students join with the code, and the teacher sees who finished which lesson and where students get stuck. Needs accounts. |
| **Teacher dashboard** | Class progress at a glance, a printable class report, and the ability to set a lesson order or lock later lessons. |
| **Hausa, Yoruba, Igbo, French and other languages** | Lessons in the learner's own language, with code staying in English. Needs the language files above and native speakers to review the stories. |
| **More lessons** | `try` and `except`, string methods, tuples and sets, list comprehensions, reading CSV and JSON, a third project (a quiz game), and a short data lesson with a chart. |
| **Printable worksheets** | A PDF page per lesson with the story, the rule and three exercises, for classrooms without computers. |
| **Placement quiz** | A short test that lets someone who already knows the basics skip ahead. |
| **Badges and goals** | Small rewards for streaks, bug hunting and finishing a track, without turning learning into a race. |

## Big ideas

| Feature | What it gives people |
|---------|----------------------|
| **Lesson authoring tool** | A web page where a teacher writes a lesson, a task and a quiz, tests them with the same checks as the code, and exports the JSON. |
| **Learning tracks** | Pick a goal (data, web, games, automation) after the basics and follow a short series of lessons and projects. |
| **Project gallery** | Learners publish a finished mini project with a link and its code, with moderation. Needs accounts. |
| **Pair mode** | Two learners edit one program at the same time in a class. |
| **Anonymous lesson statistics** (opt-in) | Counts of which lessons and tasks learners leave, with no names and no cookies, so lessons can be improved. Only if learners agree. |
| **Offline classroom pack** | One download that runs the whole course from a teacher's laptop on a school network without internet. |

## Not planned

- Ads, tracking cookies or selling data.
- Running learner code on the server. It stays in the learner's browser.
