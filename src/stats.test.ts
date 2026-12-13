import { describe, expect, it } from 'vitest';
import { EMPTY_MODEL, replay } from './engine';
import { parseNote } from './music';
import type { Answer } from './session';
import { DEFAULT_SETTINGS } from './settings';
import { dailyStats, mistakeKind, mistakes, noteStats, sessionGains, streak, weakest } from './stats';

const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).getTime();
const right = (noteShown: string, timestamp = at(1), more: Partial<Answer> = {}): Answer => ({
  timestamp,
  clef: 'treble',
  noteShown,
  keyPressed: noteShown,
  correct: true,
  responseMs: 900,
  sessionId: 1,
  ...more,
});
const wrong = (noteShown: string, keyPressed: string, timestamp = at(1)): Answer =>
  right(noteShown, timestamp, { keyPressed, correct: false });
const times = <T>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i));
const pool = ['C4', 'G4', 'C5'].map(parseNote);

it.each([
  ['C4', 'C5', 'octave'],
  ['F#4', 'F4', 'accidental'],
  ['Bb4', 'B4', 'accidental'],
  ['Bb4', 'C5', 'accidental'],
  ['G4', 'G#4', 'accidental'],
  ['G4', 'A4', 'step'],
  ['E4', 'F4', 'step'],
  ['E4', 'G4', 'third'],
  ['E4', 'C5', 'other'],
])('%s answered with %s is a mistake of kind "%s"', (shown, pressed, kind) => {
  expect(mistakeKind(shown, pressed)).toBe(kind);
});

it('counts the first wrong click of each note, and repeated pairs', () => {
  const log = [
    ...times(2, () => [wrong('G4', 'A4'), wrong('G4', 'B4'), right('G4')]).flat(),
    ...[wrong('C4', 'C5'), right('C4'), right('C5')],
  ];
  expect(mistakes(log, 'treble')).toEqual({
    kinds: [
      { kind: 'step', count: 2 },
      { kind: 'octave', count: 1 },
    ],
    pairs: [{ shown: 'G4', pressed: 'A4', count: 2 }],
  });
  expect(mistakes(log, 'bass')).toEqual({ kinds: [], pairs: [] });
});

it('reports what the last session changed', () => {
  const first = times(4, () => right('C4'));
  const second = [right('C4', at(2), { sessionId: 2 }), right('G4', at(2), { sessionId: 2 })];
  expect(sessionGains([...first, ...second], DEFAULT_SETTINGS)).toEqual({
    points: 40,
    met: ['G4'],
    mastered: ['C4'],
  });
  expect(sessionGains([], DEFAULT_SETTINGS)).toEqual({ points: 0, met: [], mastered: [] });
});

describe('noteStats', () => {
  it('sorts notes by status and finds the weakest', () => {
    const model = replay([...times(5, () => right('C4')), wrong('G4', 'A4'), right('G4')]);
    const stats = noteStats(model, 'treble', pool);
    expect(stats.map((n) => [n.name, n.status, n.points, n.firstTry])).toEqual([
      ['C4', 'mastered', 100, 1],
      ['G4', 'learning', 0, 0],
      ['C5', 'locked', 0, undefined],
    ]);
    expect(weakest(stats).map((n) => n.name)).toEqual(['G4']);
  });

  it('spots a note getting better or worse', () => {
    const misses = times(5, () => [wrong('C4', 'D4'), right('C4')]).flat();
    const hits = times(5, () => right('C4'));
    const trend = (log: Answer[]) => noteStats(replay(log), 'treble', pool)[0]!.trend;
    expect([trend([...misses, ...hits]), trend([...hits, ...misses]), trend(hits)]).toEqual(['up', 'down', undefined]);
  });
});

it('sums up each day', () => {
  const log = [wrong('C4', 'D4', at(1)), right('C4', at(1)), right('G4', at(1)), right('C4', at(3), { responseMs: 500 })];
  expect(dailyStats(log, 'treble', pool)).toEqual([
    { day: at(1, 0), notes: 2, points: 20, firstTry: 0.5, medianMs: 900 },
    { day: at(3, 0), notes: 1, points: 40, firstTry: 1, medianMs: 500 },
  ]);
});

it('counts notes without a time in the day, but not in its median', () => {
  const log = [right('C4'), right('G4', at(1), { responseMs: undefined })];
  expect(dailyStats(log, 'treble', pool)).toEqual([
    { day: at(1, 0), notes: 2, points: 20, firstTry: 1, medianMs: 900 },
  ]);
});

describe('streak', () => {
  const day = (d: number, notes = 20) => times(notes, (i) => right(i % 2 ? 'C4' : 'G4', at(d)));
  it('counts days in a row, with today still open', () => {
    const log = [...day(1), ...day(3), ...day(4), ...day(5)];
    expect(streak(log, at(5))).toBe(3);
    expect(streak(log, at(6))).toBe(3);
    expect(streak(log, at(7))).toBe(0);
  });
  it('needs 20 notes in the day', () => {
    expect(streak([...day(4, 19), ...day(5)], at(5))).toBe(1);
    expect(streak([], at(5))).toBe(0);
  });
});

it('has nothing to show for an empty log', () => {
  expect(noteStats(EMPTY_MODEL, 'treble', pool).every((n) => n.status === 'locked')).toBe(true);
  expect(dailyStats([], 'treble', pool)).toEqual([]);
});
