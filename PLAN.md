# Build plan (v0)

How to build what [REQUIREMENTS.md](REQUIREMENTS.md) describes.

**Status:** Everything planned for v0 is built: the drill, sessions, the learning engine, settings and progress. Live at <https://nicolasbonnin.github.io/piano-sheet-wire/>.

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

**Differs from the requirements:** §2 puts all data in `localStorage`. The answer log is in IndexedDB, because `localStorage` holds only about 5 MB and the whole log would be rewritten on every answer.

## The drill

1. **Static screen.** Staff, clef, note and piano.
2. **Any note.** Random notes with ledger lines, sharps and flats, plus tested pitch logic.
3. **Playable.** Click a key to answer, red keys, running score.
4. **Sound.** Each key plays its note when you answer with it.
5. **Bass clef.** Switch clefs; the piano moves with it.

How it behaves:

- **Wrong answer (Q1):** you keep clicking until you find the right key. Each wrong click is a strike.
- **Right answer (Q5):** the next note appears after the sound, 1 second later. Settings can make it appear right away. Sound plays with the answer, not when the note is shown.
- **Answering:** the key counts on release. While holding, you can slide to another key, or off the piano to cancel.
- **Range:** C4–A5 in treble and E2–C4 in bass by default, one ledger line each way. Settings can widen it to G3–C6 and C2–E4.
- **Octave (R4):** "Require octave" in settings. On: three octaves of piano, and only the exact key is right. Off: one octave, and the right note counts in any octave. It starts off on phones, where three octaves don't fit upright, and on everywhere else. Phones and bigger screens each keep their own choice, and the piano switches as soon as the view does. With one octave, each key sounds and is saved as the one nearest the note shown, so a right answer is always heard at its written pitch. Both modes share one history.
- **Phones:** held upright, the app fills the screen with the piano at the bottom and a bigger staff right above it.
- **Note names:** Do Re Mi by default, C D E in settings. The answer log always uses letters.

## Log and sessions (R10–R15)

- **Start and end (R11):** there's no Start button: a note is always waiting. A session ends by opening Progress or Settings, or closing the page.
- **What's saved:** every answer, right or wrong, the moment it's given.
- **Response time (Q6):** from the note appearing to the key being released. Averages count right answers only; wrong clicks are saved with their own time. Time in another tab doesn't count.
- **Answers without a time:** the first note of a session, and any answer after more than 15 seconds. They count as right or wrong like the rest, but stay out of every average and the target.
- **Accuracy:** right answers out of all answers, so three strikes on one note count three times.
- **No times while playing:** they're measured, but only shown in Progress, so practice doesn't feel like a race.
- **Summary:** the last session is summed up in Progress.
- **Export:** a button in Settings downloads every answer as a CSV file. Its `paused` column marks each note that took over 15 seconds, once, so counting them says how many times you stopped. The first note of a session never counts.
- **Reset:** a button in Settings erases every answer, and with them all progress. Settings stay.

## Release

The repo is public. Every push to `master` runs the tests, builds the site and deploys it to GitHub Pages (`.github/workflows/deploy.yml`).

## Learning engine, settings and progress (R16–R30)

[ENGINE.md](ENGINE.md) has every rule. The open questions were settled like this:

| Question | Answer |
|---|---|
| Q2. Slow answer is a strike? | No. It earns fewer points, so it shows up more often |
| Q3. Settings in v0 | The §8 table, plus note names and how new notes join |
| Q4. New notes | They unlock as you improve. "All at once" is a setting |
| Q7. Mastery threshold | 5 fast answers in a row |
| R22. Target time | Personal, moving towards the 1 second goal |

## Later

The ideas in §9 of the requirements: computer keyboard and MIDI input, grand staff, sync, note names on the keys, key signatures.
