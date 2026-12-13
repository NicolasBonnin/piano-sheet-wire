import { describe, expect, it } from 'vitest';
import {
  EMPTY_MODEL,
  NEW_PLANNER,
  isMastered,
  outcomeOf,
  pick,
  plan,
  pointsOf,
  record,
  replay,
  scoreOf,
  shown,
  toCards,
  type Card,
  type Model,
  type Planner,
} from './engine';
import { noteName, parseNote } from './music';
import type { Answer } from './session';

const DAY = 24 * 60 * 60 * 1000;

const card = (note: string, solvedMs: number | undefined = 500, wrongKeys: string[] = [], timestamp = 0): Card => ({
  clef: 'treble',
  note,
  wrongKeys,
  solved: true,
  solvedMs,
  timestamp,
  sessionId: 1,
});
/** Right, but with no time to judge it by. */
const untimed = (note: string, timestamp = 0): Card => ({ ...card(note, 0, [], timestamp), solvedMs: undefined });
const learn = (cards: Card[], model: Model = EMPTY_MODEL) => cards.reduce(record, model);
const repeat = (n: number, c: Card) => Array.from({ length: n }, () => c);
const stateOf = (model: Model, note: string) => model.notes.get(`treble ${note}`);

describe('toCards', () => {
  const answer = (noteShown: string, keyPressed: string, correct: boolean, more: Partial<Answer> = {}): Answer => ({
    timestamp: 0,
    clef: 'treble',
    noteShown,
    keyPressed,
    correct,
    responseMs: 700,
    sessionId: 1,
    ...more,
  });

  it('gathers the misses before the right key', () => {
    const cards = toCards([
      answer('C4', 'D4', false),
      answer('C4', 'E4', false),
      answer('C4', 'C4', true, { responseMs: 4000 }),
      answer('D4', 'D4', true),
    ]);
    expect(cards.map((c) => [c.note, c.wrongKeys, c.solvedMs])).toEqual([
      ['C4', ['D4', 'E4'], 4000],
      ['D4', [], 700],
    ]);
  });

  it('closes a note left unsolved', () => {
    const cards = toCards([
      answer('C4', 'D4', false),
      answer('C4', 'C4', true, { sessionId: 2 }),
      answer('E4', 'F4', false, { sessionId: 2 }),
      answer('E4', 'E4', true, { sessionId: 2, clef: 'bass' }),
    ]);
    expect(cards.map((c) => [c.solved, c.solvedMs])).toEqual([
      [false, undefined],
      [true, 700],
      [false, undefined],
      [true, 700],
    ]);
  });
});

describe('points', () => {
  it('gives 20 when fast, 16 down to 4 when slow, 0 when missed', () => {
    expect(scoreOf(card('C4', 2000), 2000)).toBe(20);
    expect(scoreOf(card('C4', 2001), 2000)).toBe(16);
    expect(scoreOf(card('C4', 4000), 2000)).toBe(10);
    expect(scoreOf(card('C4', 6000), 2000)).toBe(4);
    expect(scoreOf(card('C4', 60000), 2000)).toBe(4);
    expect(scoreOf(card('C4', 500, ['D4']), 2000)).toBe(0);
    expect(outcomeOf(card('C4', 500, ['D4']), 2000)).toBe('missed');
  });

  it('masters a note after five fast answers in a row, and not before', () => {
    const four = learn(repeat(4, card('C4')));
    expect([pointsOf(stateOf(four, 'C4')), isMastered(stateOf(four, 'C4'))]).toEqual([80, false]);
    const five = learn([card('C4')], four);
    expect([pointsOf(stateOf(five, 'C4')), isMastered(stateOf(five, 'C4'))]).toEqual([100, true]);
  });

  it('loses mastery on a miss and needs five more', () => {
    const missed = learn([...repeat(6, card('C4')), card('C4', 500, ['D4'])]);
    expect(pointsOf(stateOf(missed, 'C4'))).toBe(80);
    expect(isMastered(stateOf(learn(repeat(4, card('C4')), missed), 'C4'))).toBe(false);
    expect(isMastered(stateOf(learn(repeat(5, card('C4')), missed), 'C4'))).toBe(true);
  });
});

describe('answers without a time', () => {
  it('count as right, and change neither points, times nor the target', () => {
    const before = learn(repeat(3, card('C4')));
    const after = learn([untimed('C4')], before);
    expect(outcomeOf(untimed('C4'), 2000)).toBe('untimed');
    expect(stateOf(after, 'C4')).toEqual({ ...stateOf(before, 'C4'), cards: 4, firstTry: 4 });
    expect(after.targetMs).toEqual(before.targetMs);
  });

  it('still count as missed after a wrong click', () => {
    const model = learn([...repeat(3, card('C4')), { ...untimed('C4'), wrongKeys: ['D4'] }]);
    expect(stateOf(model, 'C4')).toMatchObject({ cards: 4, firstTry: 3, scores: [20, 20, 20, 0] });
  });

  it('leave a memory test due', () => {
    const model = learn([...repeat(5, card('C4')), untimed('C4', 2 * DAY)]);
    expect(stateOf(model, 'C4')!.review).toEqual({ at: DAY, passed: 0 });
  });

  it('do not bring the note back', () => {
    const planner = plan(NEW_PLANNER, EMPTY_MODEL, untimed('C4'), []);
    expect(planner.comebacks.size).toBe(0);
  });
});

describe('target time', () => {
  it('tightens when fast, loosens when slow, ignores misses', () => {
    expect(learn([card('C4', 500)]).targetMs.treble).toBeCloseTo(2985);
    expect(learn([card('C4', 9000)]).targetMs.treble).toBeCloseTo(3120);
    expect(learn([card('C4', 500, ['D4'])]).targetMs.treble).toBe(3000);
  });

  it('stays between 1 and 5 seconds, and is separate for each clef', () => {
    expect(learn(repeat(400, card('C4', 100))).targetMs).toEqual({ treble: 1000, bass: 3000 });
    expect(learn(repeat(300, card('C4', 60000))).targetMs.treble).toBe(5000);
  });
});

describe('reviews', () => {
  const master = (at: number) => learn(repeat(5, card('C4', 500, [], at)));

  it('tests a mastered note after 1, then 3, then 7 days', () => {
    let model = master(0);
    const at = () => stateOf(model, 'C4')!.review!.at / DAY;
    expect(at()).toBe(1);
    model = learn([card('C4', 500, [], 1 * DAY)], model);
    expect(at()).toBe(4);
    model = learn([card('C4', 500, [], 4 * DAY)], model);
    expect(at()).toBe(11);
  });

  it('does not count practice before the day', () => {
    const model = learn([card('C4', 500, [], DAY / 2)], master(0));
    expect(stateOf(model, 'C4')!.review).toEqual({ at: DAY, passed: 0 });
  });

  it('starts over once mastery is lost', () => {
    const model = learn([card('C4', 500, ['D4'], DAY)], master(0));
    expect(stateOf(model, 'C4')!.review).toBeUndefined();
  });
});

describe('pick', () => {
  const pool = ['C4', 'G4', 'C5', 'F5', 'E4', 'A4'].map(parseNote);
  const next = (model: Model, planner: Planner, now = 0, random = () => 0.5, notes = pool) => {
    const p = pick(model, planner, 'treble', notes, 'gradual', now, random);
    return [noteName(p.note), p.reason];
  };
  const solidNotes = (...notes: string[]) => learn(notes.flatMap((n) => repeat(4, card(n))));

  it('starts with the first landmark', () => {
    expect(next(EMPTY_MODEL, NEW_PLANNER)).toEqual(['C4', 'new']);
  });

  it('brings a missed note back 3, 8 and 20 notes later', () => {
    const model = solidNotes('C4', 'G4', 'C5');
    const missed = card('C4', 900, ['D4']);
    let planner = plan({ ...NEW_PLANNER, count: 10 }, model, missed, pool);
    const due = () => planner.comebacks.get('treble C4')?.due;
    expect(due()).toBe(14);
    expect(next(model, { ...planner, count: 14, recent: ['treble G4'] })).toEqual(['C4', 'comeback']);
    planner = plan({ ...planner, count: 14 }, model, card('C4'), pool);
    expect(due()).toBe(23);
    planner = plan({ ...planner, count: 23 }, model, card('C4'), pool);
    expect(due()).toBe(44);
    planner = plan({ ...planner, count: 44 }, model, card('C4'), pool);
    expect(due()).toBeUndefined();
  });

  it('does not bring a slow note back, but keeps the returns left from a miss', () => {
    const slow = card('C4', 9000);
    expect(plan(NEW_PLANNER, EMPTY_MODEL, slow, pool).comebacks.size).toBe(0);
    const missed = plan(NEW_PLANNER, EMPTY_MODEL, card('C4', 900, ['D4']), pool);
    const after = plan({ ...missed, count: 4 }, EMPTY_MODEL, slow, pool);
    expect(after.comebacks.get('treble C4')).toEqual({ due: 13, gaps: [20], reason: 'comeback' });
  });

  it('shows the note you mixed it up with, if you know it', () => {
    const model = solidNotes('C4', 'G4', 'A4');
    const after = (wrong: string) => plan(NEW_PLANNER, model, card('G4', 900, [wrong]), pool).comebacks;
    expect(after('A4').get('treble A4')).toEqual({ due: 6, gaps: [], reason: 'mixUp' });
    expect([...after('F5').keys()]).toEqual(['treble G4']);
  });

  const wide = ['C4', 'G4', 'C5', 'F5', 'E4', 'B4', 'A4', 'D5', 'E5', 'F4'].map(parseNote);
  const shaky = (...notes: string[]) => notes.map((n) => card(n, 900, ['D4']));
  const later = { ...NEW_PLANNER, count: 20, recent: ['treble C4', 'treble G4'] };

  it('brings new notes straight in until eight are in play', () => {
    const planner = { ...later, lastNewAt: 19 };
    const seven = learn(shaky('C4', 'G4', 'C5', 'F5', 'E4', 'B4', 'A4'));
    expect(next(seven, planner, 0, undefined, wide)).toEqual(['D5', 'new']);
    expect(next(learn([card('D5')], seven), planner, 0, undefined, wide)[1]).not.toBe('new');
  });

  it('then holds new notes back while five are being learned', () => {
    const solid = solidNotes('B4', 'A4', 'D5');
    const four = learn(shaky('C4', 'G4', 'C5', 'F5'), learn(repeat(4, card('E4')), solid));
    const five = learn(shaky('C4', 'G4', 'C5', 'F5', 'E4'), solid);
    expect(next(four, later, 0, undefined, wide)).toEqual(['E5', 'new']);
    expect(next(five, later, 0, undefined, wide)[1]).not.toBe('new');
    // Notes that were never timed are still being learned.
    const never = learn(['C4', 'G4', 'C5', 'F5', 'E4'].map((n) => untimed(n)), solid);
    expect(next(never, later, 0, undefined, wide)[1]).not.toBe('new');
  });

  it('skips the wait for a new note when nothing is being learned', () => {
    const known = ['C4', 'G4', 'C5', 'F5', 'E4', 'B4', 'A4', 'D5'];
    const planner = { ...later, lastNewAt: 19 };
    expect(next(solidNotes(...known), planner, 0, undefined, wide)).toEqual(['E5', 'new']);
    const oneShaky = learn(shaky('D5'), solidNotes(...known.slice(0, -1)));
    expect(next(oneShaky, planner, 0, undefined, wide)[1]).not.toBe('new');
  });

  it('jumps at least three steps from the last note', () => {
    const known = solidNotes(...wide.map(noteName));
    for (const last of wide) {
      const planner = { ...NEW_PLANNER, recent: [`treble ${noteName(last)}`] };
      for (let i = 0; i < 20; i++) {
        const { note } = pick(known, planner, 'treble', wide, 'gradual', 0, () => i / 20);
        expect(Math.abs(note.step - last.step)).toBeGreaterThanOrEqual(3);
      }
    }
    // New notes too: E5 is next in line, but it's right beside D5.
    const eight = solidNotes('C4', 'G4', 'C5', 'F5', 'E4', 'B4', 'A4', 'D5');
    const planner = { ...later, recent: ['treble D5'] };
    expect(next(eight, planner, 0, undefined, wide)).toEqual(['F4', 'new']);
  });

  it('makes a comeback wait while it is too close to the last note', () => {
    const known = solidNotes(...wide.map(noteName));
    const comebacks: Planner['comebacks'] = new Map([['treble B4', { due: 5, gaps: [], reason: 'comeback' }]]);
    const after = (last: string) =>
      next(known, { ...NEW_PLANNER, count: 5, comebacks, recent: [`treble ${last}`] }, 0, undefined, wide);
    expect(after('A4')[0]).not.toBe('B4');
    expect(after('C4')).toEqual(['B4', 'comeback']);
  });

  it('tests due notes first on every fifth note', () => {
    const model = learn([...repeat(5, card('C4')), ...repeat(5, card('G4')), card('C5', 900, ['D4'])]);
    const planner = { ...NEW_PLANNER, recent: ['treble C5'] };
    expect(next(model, { ...planner, count: 4 }, 2 * DAY)).toEqual(['C4', 'review']);
    expect(next(model, { ...planner, count: 4 }, DAY / 2)[1]).not.toBe('review');
    expect(next(model, { ...planner, count: 5 }, 2 * DAY)[1]).not.toBe('review');
  });

  it('never shows the same note twice in a row, even with two notes', () => {
    const two = pool.slice(0, 2);
    let [model, planner]: [Model, Planner] = [EMPTY_MODEL, NEW_PLANNER];
    let previous = '';
    for (let i = 0; i < 200; i++) {
      const p = pick(model, planner, 'treble', two, 'gradual', 0, Math.random);
      const name = noteName(p.note);
      expect(name).not.toBe(previous);
      previous = name;
      const c = card(name, 900, i % 2 ? ['D4'] : []);
      planner = plan(shown(planner, p), model, c, two);
      model = record(model, c);
    }
  });

  it('uses every note from the start when asked to', () => {
    const picked = new Set(
      Array.from({ length: 60 }, (_, i) =>
        noteName(pick(EMPTY_MODEL, NEW_PLANNER, 'treble', pool, 'all', 0, () => i / 60).note),
      ),
    );
    expect(picked.size).toBe(pool.length);
  });
});

it('learns nothing from an empty log', () => expect(replay([])).toEqual(EMPTY_MODEL));
