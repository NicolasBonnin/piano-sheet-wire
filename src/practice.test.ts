import { describe, expect, it } from 'vitest';
import { EMPTY_MODEL, replay } from './engine';
import { keyOf } from './music';
import { changeClef, closeCard, nextNote, pressKey, startPractice, type Practice } from './practice';
import { DEFAULT_SETTINGS } from './settings';

// The first note is always C4, key 60.
const begin = () => startPractice(DEFAULT_SETTINGS, EMPTY_MODEL, 1000);
/** Still on the first note, but timed. */
const start = (): Practice => ({ ...begin(), timed: true });
const press = (practice: Practice, key: number, ms = 800) => pressKey(practice, key, ms, 2000);

describe('timing', () => {
  const times = (p: Practice) => p.answers.map((a) => a.responseMs);

  it('counts the first note, but not its time', () => {
    let p = press(press(begin(), 62), 60);
    expect(p).toMatchObject({ correct: 1, strikes: 1, solved: true });
    p = nextNote(p, 2000);
    p = press(p, keyOf(p.current.note));
    expect(times(p)).toEqual([undefined, undefined, 800]);
  });

  it('stays off after changing clef, until a note is solved', () => {
    expect(changeClef(press(begin(), 62), 'bass', 2000).timed).toBe(false);
    expect(changeClef(press(begin(), 60), 'bass', 2000).timed).toBe(true);
  });

  it('drops times over 15 seconds, and goes on with the session', () => {
    const p = press(press(press(start(), 62, 15_000), 64, 15_001), 60, 17_000);
    expect(times(p)).toEqual([15_000, undefined, undefined]);
    expect(p).toMatchObject({ correct: 1, strikes: 2, solved: true });
    expect(nextNote(p, 2000)).toMatchObject({ id: 1000, correct: 1, strikes: 2, timed: true });
  });
});

describe('answering', () => {
  it('scores the right key and moves on when asked', () => {
    const solved = press(start(), 60);
    expect(solved).toMatchObject({ correct: 1, strikes: 0, solved: true });
    const next = nextNote(solved, 2000);
    expect(next.solved).toBe(false);
    expect(next.current.note).not.toEqual(solved.current.note);
  });

  it('keeps the note after a miss and counts every wrong click', () => {
    let p = press(press(press(start(), 62), 62), 72);
    expect(p).toMatchObject({ strikes: 3, correct: 0, wrongKeys: [62, 72], solved: false });
    expect(p.current).toEqual(start().current);
    p = press(p, 60);
    expect(p).toMatchObject({ strikes: 3, correct: 1 });
    expect(nextNote(p, 2000).wrongKeys).toEqual([]);
  });

  it('keeps the answer to save', () => {
    expect(pressKey(start(), 72, 640, 2000).answers.at(-1)).toEqual({
      timestamp: 2000,
      clef: 'treble',
      noteShown: 'C4',
      keyPressed: 'C5',
      correct: false,
      responseMs: 640,
      sessionId: 1000,
    });
  });
});

it('changes clef, keeps the score and learns from the note left behind', () => {
  const p = changeClef(press(start(), 62), 'bass', 2000);
  expect(p).toMatchObject({ strikes: 1, wrongKeys: [], current: { clef: 'bass' } });
  expect(p.model.notes.get('treble C4')).toMatchObject({ cards: 1, firstTry: 0 });
});

it('learns the same live as from the saved log', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let p = startPractice(DEFAULT_SETTINGS, EMPTY_MODEL, 1, random);
  for (let i = 0; i < 400; i++) {
    const answerWith = (key: number) => {
      p = pressKey(p, key, Math.round(300 + random() * 4000), i);
    };
    const key = keyOf(p.current.note);
    if (random() < 0.25) answerWith(key === 60 ? 62 : 60);
    if (i % 97 === 96) {
      p = changeClef(p, p.settings.clef === 'treble' ? 'bass' : 'treble', i, random);
      continue;
    }
    answerWith(key);
    p = nextNote(p, i, random);
  }
  expect(replay(p.answers)).toEqual(closeCard(p).model);
});

it.each(['gradual', 'all'] as const)('mixes in sharps and flats evenly, even if you keep missing flats (%s)', (newNotes) => {
  let seed = 5;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let p = startPractice({ ...DEFAULT_SETTINGS, accidentals: true, newNotes }, EMPTY_MODEL, 1, random);
  const shown: { accidental: number; reason: string }[] = [];
  for (let i = 1; i <= 1200; i++) {
    const { note, reason } = p.current;
    shown.push({ accidental: note.accidental, reason });
    const key = keyOf(note);
    if (note.accidental === -1 && random() < 0.5) p = pressKey(p, key === 60 ? 62 : 60, 900, i);
    p = nextNote(pressKey(p, key, 900, i), i, random);
  }
  const settled = shown.slice(200);
  for (const accidental of [-1, 0, 1]) {
    const share = settled.filter((s) => s.accidental === accidental).length / settled.length;
    expect(share).toBeGreaterThan(0.28);
    expect(share).toBeLessThan(0.4);
  }
  // Only a note you've never met may make it three in a row.
  const threes = shown.filter(
    (s, i) => s.accidental && i > 1 && [1, 2].every((back) => shown[i - back]!.accidental === s.accidental),
  );
  expect(threes.every((s) => s.reason === 'new')).toBe(true);
});

it('opens up faster the better you are', () => {
  const notesMetIn120 = (missEvery: number) => {
    let seed = 3;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let p = startPractice({ ...DEFAULT_SETTINGS, accidentals: true }, EMPTY_MODEL, 1, random);
    for (let i = 1; i <= 120; i++) {
      const key = keyOf(p.current.note);
      if (i % missEvery === 0) p = pressKey(p, key === 60 ? 62 : 60, 900, i);
      p = nextNote(pressKey(p, key, 900, i), i, random);
    }
    return p.model.notes.size;
  };
  expect(notesMetIn120(Infinity)).toBe(39);
  expect(notesMetIn120(2)).toBeLessThan(25);
});
