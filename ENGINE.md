# How the trainer learns from you

The rules the app uses to decide what to show, when, and how well you're doing. All the numbers live in `RULES` in [src/engine.ts](src/engine.ts).

Nothing is stored except your answers, and Settings has a button to erase them. Points, targets and progress are worked out by replaying them, so changing a rule re-reads your whole history under the new rule.

## 1. What an answer is worth

| Answer | Points |
|---|---|
| **Fast:** right on the first click, within your target time | 20 |
| **Slow:** right on the first click, over the target | 16, down to 4 at three times the target |
| **Missed:** any wrong click first | 0 |
| **Untimed:** right on the first click, but it took over 15 seconds or was the first note of a session | None: the points stay as they were |

With "Require octave" off, the right note in any octave is right. Those answers earn the same points and share the same history.

Each clef and spelling counts as its own note: Sol♭4 and Fa♯4 share a key, but you read them differently.

**A note's points are the sum of its last 5 answers, from 0 to 100.**

| Status | Meaning |
|---|---|
| Not started | Not shown yet |
| Learning | Under 60 points |
| Solid | 60 to 99 points |
| Mastered | 100 points: 5 fast answers in a row |

## 2. Your target time

Each clef has its own target. It starts at 3 seconds and follows you:

- A fast answer makes it 0.5% shorter.
- A slow answer makes it 4% longer.
- A miss or an untimed answer doesn't change it.

This settles where about 9 in 10 right answers are fast, so it keeps asking for slightly more than is comfortable. It never goes under the 1 second goal or over 5 seconds.

## 3. What comes next

The first rule that applies picks the note. The same note never shows twice in a row.

The next note is also at least 3 staff steps away, so you have to read it instead of counting up from the last one. After Do4 comes Fa4 or higher, never Re4 or Mi4. A note that's due but too close waits its turn. Closer notes only appear when there aren't enough far ones to choose from, mostly in a narrow range.

With sharps and flats on, a random draw first decides whether a natural, a sharp or a flat comes next. The rules below then pick a note of that kind. Each kind gets about a third of the turns once 4 of its notes are in play, so missing flats brings back the flats you miss, not more flats overall. Three sharps or three flats in a row only happen when the third is a new note, or when nothing else is in reach.

| # | Label on screen | When |
|---|---|---|
| 1 | Memory test | A mastered note is due for a test. At most every 5th note |
| 2 | (none) | You missed it, and its turn has come |
| 2 | Mix-up check | You pressed this note's key by mistake for another one |
| 3 | (none) | A new note, if you've met fewer than 8. After that, when fewer than 5 are still being learned and 3 notes have passed since the last new one. With none being learned, there's no wait |
| 4 | (none) | Otherwise, any note you've met. One with 0 points is 11 times as likely as a mastered one |

**Coming back.** A missed note returns after about 3 notes, then 8, then 20. Slow and untimed answers don't schedule a return, but a slow one lowers the note's points, which makes it more likely to be picked. With sharps and flats on, a missed note also waits for its kind's turn. Another miss starts it over.

**Mix-ups.** If you press La for Sol, Sol comes back and La is shown 5 notes later, so you see them apart.

**Memory tests.** A mastered note is tested after 1 day, then 3, 7, 14 and 30. Failing one takes away its mastery, and it's back in practice.

## 4. How new notes join

1. **Landmarks:** the notes others are read from. Do4, Sol4, Do5, Fa5 and Mi4 in treble; Do4, Fa3, Do3, Sol2 and La3 in bass.
2. **The other naturals,** from the middle of the staff outwards.
3. **Sharps and flats,** if you turn them on in Settings. The most common first: Fa♯, Si♭, Do♯, Mi♭, Sol♯… Mi♯, Do♭, Si♯ and Fa♭ come last.

A note whose timed answers were all fast doesn't count as "being learned". So if you already read well, the whole range opens up in one session, and if you're starting out, it waits for you.

## 5. What you can see

- **While you play:** your score, and whether the note is a memory test or a mix-up check. Times are measured but not shown.
- **Progress, last session:** points gained, notes met and mastered, score, times and slowest notes.
- **Progress, overall:** points and mastery for the clef, the strength of every note on the staff, your weakest notes, what kind of mistakes you make, and daily charts.
- **Trend of a note:** its last 5 answers against the 5 before.
- **Daily streak:** days in a row with at least 20 notes.

Points are the number to watch. Accuracy can stay flat while you improve, because the trainer keeps showing you what you find hard.

## How it was checked

All of these checks were run when slow and untimed notes also came back on a schedule.

The turns for naturals, sharps and flats were checked with simulated sessions of 150 notes. For a player who misses 40% of flats, flats went from 60–68% of the notes to 31–36% (counted from the 60th note on). A player who reads everything in about 0.9 seconds met all 39 notes of a clef by note 65 on average, instead of 102.

The checks below are older, from before those turns.

Simulated players practised 120 notes a day with the rules above, compared with starting from 3 notes and allowing any jump. Notes within two steps of the last one went from about 30% to 1% or less. In a beginner's first session, notes already seen among the last five went from 60% to 24%.

An earlier check used those older rules, with sharps and flats on. Simulated players practised 120 notes a day for 45 days (a rough model of learning, not proof with real people). An expert met all 39 notes of a clef in the first session, and a beginner 12. By day 10 the beginner's weakest notes were stronger than with random notes. In the first days random notes did slightly better on average, because they spread practice over every note at once.
