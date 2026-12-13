# Note Reading Trainer — Requirements (v0)

A web-based note-reading drill, modeled on musictheory.net's ["Keyboard Reverse" exercise](https://www.musictheory.net/exercises/keyboard-reverse). It adds per-answer metrics and adaptive practice, so the trainer pushes you on notes you miss or answer slowly.

**Status:** Draft. See [Open questions](#open-questions) before implementation.

---

## 1. Goals

- Make reading notes on the staff automatic, using short open-ended daily sessions.
- Make improvement visible over time through accuracy and response-time metrics.
- Focus practice on weak notes: missed or slow notes come back until they're mastered.

## 2. Platform

| Item | Decision |
|---|---|
| Hosting | Static site on GitHub Pages |
| Backend | None |
| Storage | Browser `localStorage` |
| Devices | One device and browser per data set. Clearing site data erases stats. CSV export (later) works as a backup. |

## 3. Core drill

- **R1.** The app shows one note at a time on a single staff.
- **R2.** The user picks the clef: **treble** or **bass**.
- **R3.** The user answers by **clicking an on-screen piano keyboard**.
- **R4.** The pressed key must match the note's **exact pitch and octave**. With "Require octave" off, the pitch is enough.
- **R5.** Enharmonic equivalents count as correct (for example, F♭5 = E5, B♯3 = C4).
- **R6.** The app **plays the note's sound**.
- **R7.** **Wrong answer:**
  - The pressed key **stays red**.
  - A **strike** is counted.
  - The correct key is **not revealed**.
  - What happens next is undecided. See Q1.
- **R8.** **Right answer:** the app moves on to the next note. See Q5 for timing relative to audio.
- **R9.** A running score is always visible: **✓ correct / ✗ strikes**.

## 4. Sessions

- **R10.** Sessions are **open-ended**: the user practices until they stop.
- **R11.** A session ends when the user ends it explicitly or closes the page. Exact rules, such as an idle timeout, are left to implementation.

## 5. Metrics

### 5.1 Per-answer log

Every answer attempt records:

| Field | Description |
|---|---|
| `timestamp` | When the answer was given |
| `clef` | `treble` or `bass` |
| `noteShown` | Written note, including accidental and octave (e.g. `Fb5`) |
| `keyPressed` | Pitch of the key clicked (e.g. `E5`) |
| `correct` | Boolean |
| `responseMs` | Time from note shown to answer, in milliseconds. Empty when the time doesn't count |
| `sessionId` | The session the answer belongs to |

### 5.2 Session summary

- **R12.** Correct count and strike count.
- **R13.** Accuracy %.
- **R14.** Average and median response time.
- **R15.** Slowest notes in the session.

### 5.3 Per-note stats

- **R16.** Accuracy for each note.
- **R17.** Average response time for each note.
- **R18.** Trend for each note: whether it's getting faster or more accurate.
- **R19.** Mastery status for each note (see §6).

### 5.4 History

- **R20.** Accuracy and speed trends across days.
- **R21.** Daily streak.

## 6. Adaptive practice ("push me")

- **R22.** **Target time: 1 second.** This is a placeholder, to be tuned later. It should live in one constant or setting so it's easy to change.
- **R23.** Each note has a **weight** that sets how often it's picked:
  - The weight goes **up** on a miss.
  - The weight goes **up** when the answer is correct but slower than the target time.
  - The weight goes **down** gradually after fast, correct answers.
- **R24.** A missed note **comes back within the next few cards**, then again at longer intervals.
- **R25.** A note counts as **mastered** after **N consecutive correct answers under the target time**. N is a placeholder; 5 is suggested.
- **R26.** Mastered notes still appear **now and then**, so they're kept fresh.
- **R27.** The same note is never shown twice in a row.

## 7. Progress view

- **R28.** A **heatmap** of note strength on the staff and/or keyboard.
- **R29.** A **"weakest notes right now"** list.

## 8. Settings (v0 candidates)

Based on musictheory.net's Customize panel. Final scope depends on Q3.

| Setting | Proposed for v0 | Notes |
|---|---|---|
| Clef | ✅ Yes | Treble or bass |
| Range (per clef) | ✅ Yes | Start small, widen over time |
| Accidentals on/off | ✅ Yes | |
| Positions (lines / spaces / both) | ✅ Yes | Cheap to add, useful early |
| Next question (immediate / after audio) | ✅ Yes | Because the app plays sound |
| Helpers (note names on keys) | ⏸ Later | |
| Note filter (drill specific notes) | ⏸ Later | Mostly replaced by adaptive weighting |
| Key signatures | ⏸ Later | |
| Challenge mode | ⏸ Later | Mostly replaced by adaptive weighting |
| Require octave | ✅ Yes | Off by default on phones: one octave of piano, so the keys are big enough. Phones and bigger screens each keep their own choice |
| Note values | ➖ Not a setting | Always whole notes |

- **R30.** Settings are saved in `localStorage`.

## 9. Out of scope for v0 (future)

- CSV export of the answer log
- Computer-keyboard input (letter names or key mapping)
- MIDI keyboard input
- Grand staff (both clefs at once)
- Syncing across devices
- The "later" settings from §8

---

## Open questions

**Q1. After a wrong answer, what happens next?**
- **(a)** The user keeps clicking until they find the right key. Every wrong click is a strike, and the clock keeps running. *(Recommended: it forces you to find the answer and still records the miss honestly.)*
- **(b)** The app moves straight to the next note.

**Q2. Should a correct answer slower than the target time count as a strike?**
Or should slowness be tracked only in the stats and the adaptive weighting?

**Q3. Which settings are in v0?**
Confirm or adjust the table in §8.

**Q4. New notes: unlock automatically, or use a fixed range?**
- **(a)** Notes unlock automatically as the current set is mastered (naturals → ledger lines → accidentals).
- **(b)** The range is whatever the user sets, and the adaptive weighting does all the pushing. *(Simpler for v0.)*

**Q5. Audio timing on a correct answer.**
Does the next note appear right away, or after the audio finishes? Also, does the sound play when the note is shown, when the key is pressed, or both?

**Q6. How is response time measured on a multi-click answer (if Q1 = a)?**
Options: time to the first click, or time to the correct click.

**Q7. Mastery threshold N.**
Is 5 consecutive fast correct answers right, or should it be different?
