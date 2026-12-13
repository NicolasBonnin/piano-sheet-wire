import { describe, expect, it } from 'vitest';
import { summarize, type Answer } from './session';

const answer = (noteShown: string, responseMs: number | undefined, correct = true, clef: Answer['clef'] = 'treble'): Answer => ({
  timestamp: 0,
  clef,
  noteShown,
  keyPressed: 'C4',
  correct,
  responseMs,
  sessionId: 1,
});

describe('summarize', () => {
  it('counts right answers and strikes', () => {
    const s = summarize([answer('C4', 500, false), answer('C4', 900, false), answer('C4', 1500), answer('D4', 700)]);
    expect(s).toMatchObject({ correct: 2, strikes: 2, accuracy: 0.5 });
  });

  it('times only the right answers', () => {
    const s = summarize([answer('C4', 100, false), answer('C4', 1000), answer('D4', 2000), answer('E4', 6000)]);
    expect(s).toMatchObject({ averageMs: 3000, medianMs: 2000 });
  });

  it('counts answers without a time, but keeps them out of the times', () => {
    const s = summarize([answer('C4', undefined), answer('D4', undefined, false), answer('D4', 2000)]);
    expect(s).toMatchObject({ correct: 2, strikes: 1, averageMs: 2000, medianMs: 2000 });
    expect(s.slowest.map((n) => n.note)).toEqual(['D4']);
  });

  it('takes the middle of an even number of times', () => {
    expect(summarize([10, 4, 1, 6].map((ms) => answer('C4', ms))).medianMs).toBe(5);
  });

  it('has no times when nothing was right', () => {
    const s = summarize([answer('C4', 100, false)]);
    expect(s).toEqual({
      correct: 0,
      strikes: 1,
      accuracy: 0,
      averageMs: undefined,
      medianMs: undefined,
      slowest: [],
    });
  });

  it('ranks notes by their average time, keeping clefs apart', () => {
    const s = summarize([
      answer('C4', 1000),
      answer('C4', 3000),
      answer('C4', 5000, true, 'bass'),
      answer('D4', 500),
    ]);
    expect(s.slowest).toEqual([
      { clef: 'bass', note: 'C4', averageMs: 5000 },
      { clef: 'treble', note: 'C4', averageMs: 2000 },
      { clef: 'treble', note: 'D4', averageMs: 500 },
    ]);
  });

  it('lists at most five slow notes', () => {
    const notes = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4'];
    expect(summarize(notes.map((n, i) => answer(n, i))).slowest.map((s) => s.note)).toEqual([
      'B4',
      'A4',
      'G4',
      'F4',
      'E4',
    ]);
  });
});
