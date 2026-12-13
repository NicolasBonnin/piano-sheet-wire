import { describe, expect, it } from 'vitest';
import { EMPTY_MODEL, replay } from './engine';
import { keyOf } from './music';
import { changeClef, closeCard, nextNote, pressKey, restart, startPractice, type Practice } from './practice';
import { DEFAULT_SETTINGS } from './settings';

// The first note is always C4, key 60.
const warmUp = () => startPractice(DEFAULT_SETTINGS, EMPTY_MODEL, 1000);
/** Past the warm-up, but still on C4. */
const start = (): Practice => ({ ...warmUp(), warmUp: false });
const press = (practice: Practice, key: number, ms = 800) => pressKey(practice, key, ms, 2000);

describe('warm-up', () => {
  it('starts the session with the first note, without counting it', () => {
    let p = press(press(warmUp(), 62), 62);
    expect(p).toMatchObject({ warmUp: true, solved: false, wrongKeys: [62] });
    p = press(p, 60);
    expect(p).toMatchObject({ id: 2000, solved: true, correct: 0, strikes: 0, answers: [], model: EMPTY_MODEL });
    p = nextNote(p, 2000);
    expect(p).toMatchObject({ warmUp: false, solved: false, wrongKeys: [] });
    expect(press(p, keyOf(p.current.note))).toMatchObject({ correct: 1, answers: [{ sessionId: 2000 }] });
  });

  it('goes on after changing clef, until a note is solved', () => {
    const p = changeClef(press(warmUp(), 62), 'bass', 2000);
    expect(p).toMatchObject({ warmUp: true, wrongKeys: [], current: { clef: 'bass' } });
  });
});

it('restarts on the same note, which no longer counts', () => {
  const missed = press(nextNote(press(start(), 60), 2000), 60);
  const p = restart(missed, 5000);
  expect(p).toMatchObject({ id: 5000, warmUp: true, solved: false, answers: [], correct: 0, strikes: 0, wrongKeys: [] });
  expect(p.current).toEqual(missed.current);
  expect(p.model).toEqual(replay(missed.answers));
  expect(p.planner.comebacks.size).toBeGreaterThan(0);
  expect(press(p, keyOf(p.current.note))).toMatchObject({ solved: true, correct: 0, answers: [] });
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
