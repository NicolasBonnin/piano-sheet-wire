import { describe, expect, it } from 'vitest';
import { toCsv } from './csv';
import { keyOf } from './music';
import { EMPTY_MODEL } from './engine';
import { MAX_ANSWER_MS, changeClef, nextNote, pressKey, startPractice, type Practice } from './practice';
import { DEFAULT_SETTINGS } from './settings';
import type { Answer } from './session';

const START = new Date(2026, 11, 13, 11, 28, 2).getTime();
const LATE = MAX_ANSWER_MS + 1;

const begin = (now = START) => startPractice(DEFAULT_SETTINGS, EMPTY_MODEL, now, () => 0.5);
const right = (p: Practice, ms: number) => pressKey(p, keyOf(p.current.note), ms, START);
const wrong = (p: Practice, ms: number) => pressKey(p, keyOf(p.current.note) + 1, ms, START);
const next = (p: Practice) => nextNote(p, START, () => 0.5);

/** The `paused` column. */
const paused = (answers: Answer[]) =>
  toCsv(answers)
    .split('\r\n')
    .slice(1)
    .map((row) => row.split(',').at(-1) === 'true');

describe('toCsv', () => {
  it('writes one row per answer, in local time', () => {
    const answer: Answer = {
      timestamp: new Date(2026, 11, 13, 11, 29, 25).getTime(),
      clef: 'treble',
      noteShown: 'Fb5',
      keyPressed: 'E5',
      correct: true,
      responseMs: 1240,
      sessionId: START,
    };
    expect(toCsv([answer, { ...answer, correct: false, responseMs: undefined }])).toBe(
      [
        'time,session,clef,noteShown,keyPressed,correct,responseMs,paused',
        '2026-12-13 11:29:25,2026-12-13 11:28:02,treble,Fb5,E5,true,1240,false',
        '2026-12-13 11:29:25,2026-12-13 11:28:02,treble,Fb5,E5,false,,true',
      ].join('\r\n'),
    );
  });

  it('writes only the column names without answers', () => {
    expect(toCsv([])).toBe('time,session,clef,noteShown,keyPressed,correct,responseMs,paused');
  });
});

describe('paused', () => {
  it('marks a note past the limit, but not the first note of a session', () => {
    const p = right(next(right(next(right(begin(), LATE)), 900)), LATE);
    expect(paused(p.answers)).toEqual([false, false, true]);
  });

  it('counts one pause per note, however many clicks follow it', () => {
    const p = right(wrong(wrong(wrong(next(right(begin(), 0)), 3000), LATE), LATE), LATE);
    expect(paused(p.answers)).toEqual([false, false, true, false, false]);
    expect(paused(right(next(p), LATE).answers).at(-1)).toBe(true);
  });

  it('does not count a first note left unsolved by changing clef', () => {
    const p = right(changeClef(wrong(begin(), 0), 'bass', START, () => 0.5), LATE);
    expect(paused(p.answers)).toEqual([false, false]);
  });

  it('starts over with each session', () => {
    const first = right(next(right(begin(), 0)), 900);
    const second = right(begin(START + 60_000), 0);
    expect(paused([...first.answers, ...second.answers])).toEqual([false, false, false]);
  });
});
