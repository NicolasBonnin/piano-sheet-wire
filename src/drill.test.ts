import { expect, it } from 'vitest';
import { pressKey, startDrill, switchClef, type Drill } from './drill';

// C♭4, as in the original sketch. Its key is B3 (59).
const drill: Drill = {
  clef: 'treble',
  note: { step: 28, accidental: -1 },
  wrongKeys: [],
  correct: 0,
  strikes: 0,
};

it('moves on after the right key', () => {
  const next = pressKey(drill, 59);
  expect(next).toMatchObject({ correct: 1, strikes: 0, wrongKeys: [] });
  expect(next.note).not.toEqual(drill.note);
});

it('keeps the note and marks the key after a miss', () => {
  expect(pressKey(drill, 60)).toEqual({ ...drill, wrongKeys: [60], strikes: 1 });
});

it('rejects the right note in the wrong octave', () => {
  expect(pressKey(drill, 71)).toMatchObject({ correct: 0, strikes: 1, note: drill.note });
});

it('counts every wrong click, then clears the marks on the right key', () => {
  let d = pressKey(pressKey(pressKey(drill, 60), 60), 61);
  expect(d).toMatchObject({ strikes: 3, wrongKeys: [60, 61] });
  d = pressKey(d, 59);
  expect(d).toMatchObject({ correct: 1, strikes: 3, wrongKeys: [] });
});

it('keeps the score when the clef changes', () => {
  const d = switchClef(pressKey(pressKey(drill, 60), 59), 'bass');
  expect(d).toMatchObject({ clef: 'bass', correct: 1, strikes: 1, wrongKeys: [] });
  expect(switchClef(d, 'bass')).toBe(d);
});

it('starts at zero', () => {
  expect(startDrill('bass')).toMatchObject({ clef: 'bass', correct: 0, strikes: 0 });
});
