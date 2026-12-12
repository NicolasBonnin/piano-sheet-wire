# Build plan (v0)

How to build what [REQUIREMENTS.md](REQUIREMENTS.md) describes.

**Status:** Proposed. Nothing is built yet.

## Stack

| Part | Choice |
|---|---|
| UI | React + TypeScript |
| Build | Vite, static output |
| Staff and keyboard | Hand-written SVG components |
| Sound | Web Audio API with a few bundled piano samples |
| Answer log | IndexedDB, through `idb` |
| Settings | `localStorage` |
| Tests | Vitest |
| Deploy | GitHub Actions, on push to `master` |

The drill logic (picking notes, scoring, mastery, stats) is plain TypeScript with no React in it, so it can be tested and tuned on its own.

**Differs from the requirements:** §2 puts all data in `localStorage`. The answer log moves to IndexedDB, because `localStorage` holds only about 5 MB and the whole log would be rewritten on every answer.

## Stages

1. **Setup.** Vite project, Vitest, and a workflow that tests and deploys. *Done when an empty page is live.*
2. **Core drill.** Pitch logic, staff, keyboard, sound, score, clef choice (R1–R9). *Done when you can practice with random notes.*
3. **Log and sessions.** Save every answer, show the session summary (R10–R15). *Done when answers survive a reload.*
4. **Adaptive practice.** Weights, returning notes, mastery (R22–R27). *Done when missed and slow notes come back, with tests covering it.*
5. **Settings.** Range, accidentals, positions, next-question timing (R30, §8). *Done when choices survive a reload.*
6. **Progress.** Per-note stats, history, streak, heatmap, weakest notes (R16–R21, R28–R29). *Done when the progress view shows real data.*

## To decide first

**Hosting (before stage 1).** GitHub Pages needs a paid plan for a private repo. Otherwise, make the repo public or use another static host.

**Open questions.** Suggested answers, not confirmed:

| Question | Suggestion | Needed by |
|---|---|---|
| Q1. After a wrong answer | (a) Keep clicking until it's right | Stage 2 |
| Q2. Slow answer is a strike? | No, it only affects stats and weighting | Stage 2 |
| Q5. Audio timing | Play on key press, next note right away | Stage 2 |
| Q6. Response time | Time to the correct click; wrong clicks are logged with their own time | Stage 3 |
| Q4. New notes | (b) Fixed range set by the user | Stage 4 |
| Q7. Mastery threshold | 5, kept in one constant | Stage 4 |
| Q3. Settings in v0 | The §8 table as it is | Stage 5 |
