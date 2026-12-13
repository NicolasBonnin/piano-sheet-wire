// The learning engine. Everything it knows comes from replaying the answer log,
// so changing a rule here re-reads your whole history under the new rule.

import { keyOf, noteName, parseNote, type Accidental, type Clef, type Note } from './music';
import { sum } from './numbers';
import type { Answer } from './session';

export const RULES = {
  /** The time every note should end up under. */
  goalMs: 1000,

  // The target is personal: it starts easy and follows your pace in each clef.
  // These steps balance out when about 9 in 10 right answers beat it.
  startTargetMs: 3000,
  maxTargetMs: 5000,
  fastTightens: 0.995,
  slowLoosens: 1.04,

  // A note's points are the sum of its last answers, 100 at most.
  scoredAnswers: 5,
  fastPoints: 20,
  /** A slow answer earns from 16 points just over the target… */
  slowPointsMax: 16,
  /** …down to 4 at three times the target or more. */
  slowPointsMin: 4,

  /** Below this a note is still being learned, unless every timed answer was fast. */
  learnedPoints: 60,
  /** New notes wait while this many are still being learned. */
  maxLearning: 5,
  /** New notes come straight in until this many are in play. */
  startNotes: 8,
  /** Staff steps from one note to the next, at least, so you can't just count up from the last one. */
  minJump: 3,
  /** Naturals, sharps and flats come equally often once this many of each are in play. */
  fullTurn: 4,
  newNoteGap: 3,

  /** How many notes later a missed or slow note comes back, each time it's fast. */
  comebackAfterMiss: [3, 8, 20],
  comebackAfterSlow: [6, 20],
  /** When the note you mixed it up with is shown for contrast. */
  mixUpGap: 5,

  /** Mastered notes are tested again after this many days, each time you pass. */
  reviewDays: [1, 3, 7, 14, 30],
  /** At most one such test every few notes. */
  reviewEvery: 5,
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** One note shown, and everything clicked until it was solved or left. */
export interface Card {
  clef: Clef;
  note: string;
  wrongKeys: string[];
  /** The right key was found. */
  solved: boolean;
  /** Time to the right key. Undefined if it was never found, or its time doesn't count. */
  solvedMs: number | undefined;
  timestamp: number;
  sessionId: number;
}

/** `untimed` is right on the first click, without a time to judge it by. */
export type Outcome = 'fast' | 'slow' | 'missed' | 'untimed';

export interface NoteState {
  cards: number;
  /** Cards answered right on the first click. */
  firstTry: number;
  /** Points of the latest answers, oldest first. Twice as many as count, for the trend. */
  scores: number[];
  /** Times of the latest first-click answers. */
  times: number[];
  onlyFast: boolean;
  lastSeen: number;
  /** Set while mastered: when to test it again, and how many tests were passed. */
  review: { at: number; passed: number } | undefined;
}

export interface Model {
  notes: ReadonlyMap<string, NoteState>;
  targetMs: Readonly<Record<Clef, number>>;
}

export const EMPTY_MODEL: Model = {
  notes: new Map(),
  targetMs: { treble: RULES.startTargetMs, bass: RULES.startTargetMs },
};

export const noteId = (clef: Clef, note: string) => `${clef} ${note}`;

/** Groups answers into cards: clicks on one note up to the right one. */
export function toCards(answers: Answer[]): Card[] {
  const cards: Card[] = [];
  let open: Card | undefined;
  for (const a of answers) {
    if (!open || open.clef !== a.clef || open.note !== a.noteShown || open.sessionId !== a.sessionId) {
      open = {
        clef: a.clef,
        note: a.noteShown,
        wrongKeys: [],
        solved: false,
        solvedMs: undefined,
        timestamp: a.timestamp,
        sessionId: a.sessionId,
      };
      cards.push(open);
    }
    open.timestamp = a.timestamp;
    if (a.correct) {
      open.solved = true;
      open.solvedMs = a.responseMs;
      open = undefined;
    } else {
      open.wrongKeys.push(a.keyPressed);
    }
  }
  return cards;
}

export function outcomeOf(card: Card, targetMs: number): Outcome {
  if (!card.solved || card.wrongKeys.length > 0) return 'missed';
  if (card.solvedMs === undefined) return 'untimed';
  return card.solvedMs <= targetMs ? 'fast' : 'slow';
}

/** Points for one answer: 20 if fast, 16 down to 4 if slow, 0 if missed. None if untimed. */
export function scoreOf(card: Card, targetMs: number): number | undefined {
  const outcome = outcomeOf(card, targetMs);
  if (outcome === 'untimed') return undefined;
  if (outcome === 'missed') return 0;
  if (outcome === 'fast') return RULES.fastPoints;
  const { slowPointsMax: max, slowPointsMin: min } = RULES;
  const lateness = Math.min((card.solvedMs! / targetMs - 1) / 2, 1);
  return Math.round(max - (max - min) * lateness);
}

export function pointsOf(state: NoteState | undefined): number {
  return state ? sum(state.scores.slice(-RULES.scoredAnswers)) : 0;
}

export const isMastered = (state: NoteState | undefined) => pointsOf(state) === 100;

const isLearning = (state: NoteState) =>
  pointsOf(state) < RULES.learnedPoints && !(state.onlyFast && state.scores.length);

/** Takes one card into account. */
export function record(model: Model, card: Card): Model {
  const id = noteId(card.clef, card.note);
  const targetMs = model.targetMs[card.clef];
  const outcome = outcomeOf(card, targetMs);
  const before = model.notes.get(id);
  const score = scoreOf(card, targetMs);
  const latest = (values: number[] = [], value: number | undefined) =>
    value === undefined ? values : [...values, value].slice(-RULES.scoredAnswers * 2);

  const state: NoteState = {
    cards: (before?.cards ?? 0) + 1,
    firstTry: (before?.firstTry ?? 0) + (outcome === 'missed' ? 0 : 1),
    scores: latest(before?.scores, score),
    times: latest(before?.times, outcome === 'missed' ? undefined : card.solvedMs),
    onlyFast: (before?.onlyFast ?? true) && (outcome === 'fast' || outcome === 'untimed'),
    lastSeen: card.timestamp,
    review: undefined,
  };
  // An untimed answer doesn't pass a test, so the note stays due.
  if (isMastered(state)) {
    state.review = outcome === 'untimed' ? before?.review : nextReview(before?.review, card.timestamp);
  }

  const factor = { fast: RULES.fastTightens, slow: RULES.slowLoosens, missed: 1, untimed: 1 }[outcome];
  const newTarget = Math.min(Math.max(targetMs * factor, RULES.goalMs), RULES.maxTargetMs);
  return {
    notes: new Map(model.notes).set(id, state),
    targetMs: { ...model.targetMs, [card.clef]: newTarget },
  };
}

function nextReview(review: NoteState['review'], now: number): NoteState['review'] {
  const after = (passed: number) => ({
    passed,
    at: now + RULES.reviewDays[Math.min(passed, RULES.reviewDays.length - 1)]! * DAY_MS,
  });
  if (!review) return after(0);
  return now >= review.at ? after(review.passed + 1) : review;
}

export function replay(answers: Answer[]): Model {
  return toCards(answers).reduce(record, EMPTY_MODEL);
}

/** Why a note was picked. */
export type Reason = 'new' | 'comeback' | 'mixUp' | 'review' | 'practice';

export interface Pick {
  clef: Clef;
  note: Note;
  reason: Reason;
}

/** What to bring back during one session. */
export interface Planner {
  /** Notes answered so far. */
  count: number;
  /** The latest notes shown, newest first. */
  recent: string[];
  lastNewAt: number;
  comebacks: ReadonlyMap<string, { due: number; gaps: number[]; reason: 'comeback' | 'mixUp' }>;
}

export const NEW_PLANNER: Planner = {
  count: 0,
  recent: [],
  lastNewAt: -Infinity,
  comebacks: new Map(),
};

/** Schedules comebacks after a card. `model` is the one from before the card. */
export function plan(planner: Planner, model: Model, card: Card, pool: Note[]): Planner {
  const id = noteId(card.clef, card.note);
  const count = planner.count + 1;
  const comebacks = new Map(planner.comebacks);
  const outcome = outcomeOf(card, model.targetMs[card.clef]);

  const [gap, ...gaps] =
    outcome === 'missed'
      ? RULES.comebackAfterMiss
      : outcome === 'slow' || outcome === 'untimed'
        ? RULES.comebackAfterSlow
        : (comebacks.get(id)?.gaps ?? []);
  comebacks.delete(id);
  if (gap !== undefined) comebacks.set(id, { due: count + gap, gaps, reason: 'comeback' });

  const mixedUp = card.wrongKeys[0] && mixUpOf(card, card.wrongKeys[0], model, pool);
  if (mixedUp && !comebacks.has(mixedUp)) {
    comebacks.set(mixedUp, { due: count + RULES.mixUpGap, gaps: [], reason: 'mixUp' });
  }
  return { ...planner, count, comebacks };
}

/** The known note that the wrong key stands for, if any. */
function mixUpOf(card: Card, wrongKey: string, model: Model, pool: Note[]): string | undefined {
  const key = keyOf(parseNote(wrongKey));
  // The pool lists naturals first, so those win over enharmonic spellings.
  return pool
    .filter((note) => keyOf(note) === key)
    .map((note) => noteId(card.clef, noteName(note)))
    .find((id) => model.notes.has(id));
}

/** Chooses the next note from the pool, which must not be empty. */
export function pick(
  model: Model,
  planner: Planner,
  clef: Clef,
  pool: Note[],
  newNotes: 'gradual' | 'all',
  now: number,
  random: () => number,
): Pick {
  const all = pool.map((note) => {
    const id = noteId(clef, noteName(note));
    return { id, note, state: model.notes.get(id) };
  });
  const chosen = (note: Note, reason: Reason): Pick => ({ clef, note, reason });

  const [last, secondLast] = planner.recent;
  const unseen = all.filter((n) => !n.state);
  const known = newNotes === 'all' ? all : all.filter((n) => n.state);
  const open = known.filter((n) => n.id !== last);
  const [lastClef, lastName] = last?.split(' ') ?? [];
  const lastStep = lastClef === clef ? parseNote(lastName!).step : undefined;
  const isFar = ({ note }: { note: Note }) =>
    lastStep === undefined || Math.abs(note.step - lastStep) >= RULES.minJump;
  // In a narrow range there may be nothing far enough.
  const far = open.filter(isFar);
  const reachable = far.length ? far : open;

  // Naturals, sharps and flats take random turns, so the kind you miss most can't take over.
  const sign = drawSign(reachable.map((n) => n.note), planner.recent, random);
  const ready = reachable.filter((n) => n.note.accidental === sign);

  // 1. A test of a mastered note whose time has come.
  if (planner.count % RULES.reviewEvery === RULES.reviewEvery - 1) {
    const [due] = ready
      .filter((n) => n.state?.review && n.state.review.at <= now)
      .sort((a, b) => a.state!.review!.at - b.state!.review!.at);
    if (due) return chosen(due.note, 'review');
  }

  // 2. A missed, slow or mixed-up note whose turn has come.
  const [comeback] = ready
    .map((n) => ({ ...n, plan: planner.comebacks.get(n.id) }))
    .filter((n) => n.plan && n.plan.due <= planner.count)
    .sort((a, b) => a.plan!.due - b.plan!.due);
  if (comeback) return chosen(comeback.note, comeback.plan!.reason);

  // 3. A new note, once the current ones are under control.
  if (newNotes === 'gradual' && unseen.length) {
    const learning = known.filter((n) => isLearning(n.state!)).length;
    const spaced = planner.count - planner.lastNewAt >= RULES.newNoteGap;
    const starting = known.length < RULES.startNotes;
    if (open.length < 2 || starting || (learning < RULES.maxLearning && spaced)) {
      return chosen((unseen.find(isFar) ?? unseen[0]!).note, 'new');
    }
    // Nothing left to learn: no need to wait.
    const sameSign = unseen.find((n) => n.note.accidental === sign && isFar(n));
    if (learning === 0 && sameSign) return chosen(sameSign.note, 'new');
  }

  // 4. Practice, where weaker notes are more likely: from 1 at 100 points to 11 at 0.
  if (!open.length) return chosen(all[0]!.note, 'practice');
  const fresh = open.filter((n) => n.id !== secondLast);
  const candidates = [fresh.filter(isFar), fresh].find((notes) => notes.length >= 3) ?? open;
  const turn = candidates.filter((n) => n.note.accidental === sign);
  const choices = turn.length ? turn : candidates;
  const weights = choices.map((n) => 1 + (100 - pointsOf(n.state)) / 10);
  let ticket = random() * sum(weights);
  const index = weights.findIndex((weight) => (ticket -= weight) < 0);
  const choice = choices.at(index)!;
  return chosen(choice.note, choice.state ? 'practice' : 'new');
}

/** Whether a natural, a sharp or a flat comes next. Never a third sharp or flat in a row, if it can be helped. */
function drawSign(notes: Note[], recent: string[], random: () => number): Accidental | undefined {
  const [last, secondLast] = recent.map((id) => parseNote(id.split(' ')[1]!).accidental);
  const rested = notes.filter((n) => n.accidental === 0 || n.accidental !== last || last !== secondLast);
  const tickets = ([0, 1, -1] as const).flatMap((sign) =>
    (rested.length ? rested : notes).filter((n) => n.accidental === sign).slice(0, RULES.fullTurn),
  );
  return tickets[Math.floor(random() * tickets.length)]?.accidental;
}

/** Notes down what was just shown. */
export function shown(planner: Planner, { clef, note, reason }: Pick): Planner {
  return {
    ...planner,
    recent: [noteId(clef, noteName(note)), ...planner.recent].slice(0, 2),
    lastNewAt: reason === 'new' ? planner.count : planner.lastNewAt,
  };
}
