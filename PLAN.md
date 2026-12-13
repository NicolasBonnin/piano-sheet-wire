# Build plan (v0)

How to build what [REQUIREMENTS.md](REQUIREMENTS.md) describes.

**Status:** The drill (blocks 1–5) is released at <https://nicolasbonnin.github.io/piano-sheet-wire/>. Metrics and adaptive practice come next.

## Stack

| Part | Choice |
|---|---|
| UI | React + TypeScript |
| Build | Vite, static output |
| Staff and keyboard | SVG components; clef, accidental and note shapes from the Bravura font (OFL) |
| Sound | Web Audio API with 17 bundled samples from Salamander Grand Piano (CC BY 3.0, credit required) |
| Answer log | IndexedDB, through `idb` |
| Settings | `localStorage` |
| Tests | Vitest |
| Deploy | GitHub Actions, on push to `master` |

The drill logic (picking notes, scoring, mastery, stats) is plain TypeScript with no React in it, so it can be tested and tuned on its own.

**Differs from the requirements:** §2 puts all data in `localStorage`. The answer log will go in IndexedDB, because `localStorage` holds only about 5 MB and the whole log would be rewritten on every answer.

## Now: a working drill

1. **Static screen.** Staff, clef, note and piano.
2. **Any note.** Random notes with ledger lines, sharps and flats, plus tested pitch logic.
3. **Playable.** Click a key to answer, red keys, running score.
4. **Sound.** Each key plays its note when you answer with it.
5. **Bass clef.** Switch clefs; the piano moves with it.

How it behaves:

- **Wrong answer (Q1):** you keep clicking until you find the right key. Each wrong click is a strike.
- **Right answer (Q5):** the next note appears at once. Sound plays with the answer, not when the note is shown.
- **Answering:** the key counts on release. While holding, you can slide to another key, or off the piano to cancel.
- **Range:** C4–A5 in treble and E2–C4 in bass, one ledger line each way. Naturals, sharps and flats are mixed.
- **Nothing is saved.** The score resets on reload.

## Release

The repo is public. Every push to `master` runs the tests, builds the site and deploys it to GitHub Pages (`.github/workflows/deploy.yml`).

## Later

1. **Log and sessions.** Save every answer, show the session summary (R10–R15).
2. **Adaptive practice.** Weights, returning notes, mastery (R22–R27).
3. **Settings.** Range, accidentals, positions, next-question timing (R30, §8).
4. **Progress.** Per-note stats, history, streak, heatmap, weakest notes (R16–R21, R28–R29).

Suggested answers to the questions still open, not confirmed:

| Question | Suggestion |
|---|---|
| Q2. Slow answer is a strike? | No, it only affects stats and weighting |
| Q3. Settings in v0 | The §8 table as it is |
| Q4. New notes | (b) Fixed range set by the user |
| Q6. Response time | Time to the correct click; wrong clicks are logged with their own time |
| Q7. Mastery threshold | 5, kept in one constant |
