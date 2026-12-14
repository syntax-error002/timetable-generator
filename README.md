# 📅 Smart Timetable Generator

[![CI](https://github.com/syntax-error002/timetable-generator/actions/workflows/ci.yml/badge.svg)](https://github.com/syntax-error002/timetable-generator/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/demo-live-6366f1.svg)](https://syntax-error002.github.io/timetable-generator/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Zero dependencies](https://img.shields.io/badge/dependencies-0-10b981.svg)

**Type in your exams. Get a day-by-day study plan with revision days, then drop it straight into Google Calendar.**

No sign-up, no server, no AI guesswork: a small, tested scheduling algorithm that runs entirely in your browser.

### 👉 [Open the live demo](https://syntax-error002.github.io/timetable-generator/)

---

## Why it's useful

Exam season usually means a messy list of papers and a vague feeling that you should "start with the hard one". This tool turns that list into a plan:

- **Every subject gets its fair share.** Each study slot goes to the subject that needs the fastest pace (hours still needed ÷ study days left), so nothing gets forgotten until the night before.
- **Revision day before every exam**, and an evening revision slot when two exams are back to back.
- **Honest warnings.** If there isn't enough time, it tells you which subject is short and by how many hours instead of pretending.
- **Export anywhere.** Download an `.ics` file for Google Calendar, Apple Calendar or Outlook, or print / save as PDF.
- **Private.** Your subjects stay in your browser's local storage. Nothing is uploaded.

## Quick start

Use the [hosted version](https://syntax-error002.github.io/timetable-generator/), or run it locally:

```bash
git clone https://github.com/syntax-error002/timetable-generator.git
cd timetable-generator
python3 -m http.server 8000   # then open http://localhost:8000
```

There's no build step. Opening `index.html` directly also works.

1. Add each subject with its exam date and a difficulty from 1 to 10.
2. Pick a start date, your daily study hours and how long one session should be.
3. Press **Generate Timetable**, then **Add to Calendar (.ics)** or **Print / Save as PDF**.

## How the scheduler works

All the logic lives in [`scheduler.js`](scheduler.js), a dependency-free module that runs in the browser and in Node.

| Rule | Detail |
|---|---|
| Hours needed | `difficulty × 3` hours per subject |
| Exam day | Shows the exam (or exams, if two fall on one day) |
| Day before an exam | Revision only, split across your daily hours |
| Back-to-back exams | An evening revision slot after the first exam |
| Ordinary days | Each slot goes to the subject with the highest required pace; no subject twice in a row if another still needs time |
| Breaks | 30 minutes between sessions, nothing scheduled past 11 PM |
| Dates | Handled as plain `YYYY-MM-DD` dates in UTC, so plans don't shift a day in time zones like IST |

You can use it from your own code too:

```js
const { generateTimetable, toICS } = require('./scheduler.js');

const plan = generateTimetable({
  startDate: '2026-12-14',
  dailyHours: 4,
  sessionLength: 2,
  subjects: [
    { id: 1, name: 'Physics', examDate: '2027-01-10', difficulty: 9 },
    { id: 2, name: 'English', examDate: '2027-01-14', difficulty: 4 },
  ],
});

console.log(plan.summary);   // hours needed vs planned per subject
console.log(plan.warnings);  // e.g. not enough time for a subject
require('fs').writeFileSync('plan.ics', toICS(plan.days));
```

## Development

```bash
npm test   # runs the scheduler test suite with Node's built-in test runner
```

Tests cover date handling across time zones, fair distribution between subjects, same-day and back-to-back exams, non-overlapping sessions, shortfall warnings and calendar export. CI runs them on Node 18, 20 and 22.

```
timetable-generator/
├── index.html        # Page structure
├── style.css         # Dark glassmorphism theme, print styles
├── scheduler.js      # Scheduling engine (pure functions, no DOM)
├── script.js         # UI: forms, rendering, local storage, downloads
└── test/             # node:test suite for scheduler.js
```

## Roadmap

- [ ] Days off (e.g. no study on Sundays)
- [ ] Custom hours per subject
- [ ] Pomodoro mode
- [ ] Light theme

Ideas and pull requests are welcome. Open an [issue](https://github.com/syntax-error002/timetable-generator/issues) to discuss a change first.

## License

[MIT](LICENSE) © Shaswat Kureel

If this saved you some exam stress, a ⭐ helps other students find it.
