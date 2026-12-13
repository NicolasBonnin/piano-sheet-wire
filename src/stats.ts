// Numbers for the session summary and the progress view.

import {
  EMPTY_MODEL,
  RULES,
  isMastered,
  noteId,
  pointsOf,
  record,
  replay,
  toCards,
  type Card,
  type Model,
  type NoteState,
} from './engine';
import { keyOf, noteName, parseNote, type Clef, type Note } from './music';
import { average, median } from './numbers';
import type { Answer } from './session';
import { notePool, type Settings } from './settings';

/** A day counts towards the streak from this many notes. */
export const STREAK_NOTES = 20;

export function totalPoints(model: Model, clef: Clef, pool: Note[]): number {
  return pool.reduce((total, note) => total + pointsOf(model.notes.get(noteId(clef, noteName(note)))), 0);
}

export interface Gains {
  points: number;
  /** Logged names, in both lists. */
  met: string[];
  mastered: string[];
}

/** What the latest session changed. `answers` is the whole log. */
export function sessionGains(answers: Answer[], settings: Settings): Gains {
  const id = answers.at(-1)?.sessionId;
  const before = replay(answers.filter((a) => a.sessionId !== id));
  const after = replay(answers);
  const gains: Gains = { points: 0, met: [], mastered: [] };
  for (const clef of ['treble', 'bass'] as const) {
    const pool = notePool(settings, clef);
    gains.points += totalPoints(after, clef, pool) - totalPoints(before, clef, pool);
    for (const name of pool.map(noteName)) {
      const [old, now] = [before, after].map((m) => m.notes.get(noteId(clef, name)));
      if (now && !old) gains.met.push(name);
      if (isMastered(now) && !isMastered(old)) gains.mastered.push(name);
    }
  }
  return gains;
}

export type Status = 'locked' | 'learning' | 'solid' | 'mastered';
export type Trend = 'up' | 'down' | 'steady';

export interface NoteStats {
  name: string;
  note: Note;
  status: Status;
  points: number;
  /** The rest is undefined until there's enough to go by. */
  firstTry: number | undefined;
  averageMs: number | undefined;
  trend: Trend | undefined;
}

export function noteStats(model: Model, clef: Clef, pool: Note[]): NoteStats[] {
  return pool.map((note) => {
    const name = noteName(note);
    const state = model.notes.get(noteId(clef, name));
    const points = pointsOf(state);
    return {
      name,
      note,
      points,
      status: !state
        ? 'locked'
        : isMastered(state)
          ? 'mastered'
          : points >= RULES.learnedPoints
            ? 'solid'
            : 'learning',
      firstTry: state && state.firstTry / state.cards,
      averageMs: state?.times.length ? average(state.times) : undefined,
      trend: state && trendOf(state),
    };
  });
}

/** Compares the latest five answers with the ones before. */
function trendOf({ scores }: NoteState): Trend | undefined {
  const recent = scores.slice(-RULES.scoredAnswers);
  const earlier = scores.slice(0, -RULES.scoredAnswers);
  if (earlier.length < 3) return undefined;
  const change = average(recent) - average(earlier);
  return change > 2 ? 'up' : change < -2 ? 'down' : 'steady';
}

/** The notes that need the most work: fewest points first, then slowest. */
export function weakest(stats: NoteStats[], count = 5): NoteStats[] {
  return stats
    .filter((n) => n.status === 'learning' || n.status === 'solid')
    .sort((a, b) => a.points - b.points || (b.averageMs ?? Infinity) - (a.averageMs ?? Infinity))
    .slice(0, count);
}

const dayOf = (timestamp: number) => new Date(timestamp).setHours(0, 0, 0, 0);

export interface DayStats {
  /** Midnight, local time. */
  day: number;
  notes: number;
  points: number;
  firstTry: number;
  medianMs: number | undefined;
}

/** One entry per day practised in a clef, oldest first. */
export function dailyStats(answers: Answer[], clef: Clef, pool: Note[]): DayStats[] {
  const days = Map.groupBy(
    toCards(answers).filter((card) => card.clef === clef),
    (card) => dayOf(card.timestamp),
  );
  let model = EMPTY_MODEL;
  return [...days].map(([day, cards]) => {
    model = cards.reduce(record, model);
    const firstTry = cards.filter((c) => c.solved && !c.wrongKeys.length);
    const times = firstTry.map((c) => c.solvedMs).filter((ms) => ms !== undefined);
    return {
      day,
      notes: cards.length,
      points: totalPoints(model, clef, pool),
      firstTry: firstTry.length / cards.length,
      medianMs: times.length ? median(times) : undefined,
    };
  });
}

/** Days in a row with enough practice. Today only adds, so it can't break it yet. */
export function streak(answers: Answer[], now: number): number {
  const notes = Map.groupBy(toCards(answers), (card) => dayOf(card.timestamp));
  const counts = (day: Date) => (notes.get(day.getTime())?.length ?? 0) >= STREAK_NOTES;
  const day = new Date(dayOf(now));
  let days = counts(day) ? 1 : 0;
  for (day.setDate(day.getDate() - 1); counts(day); day.setDate(day.getDate() - 1)) days++;
  return days;
}

export type MistakeKind = 'octave' | 'accidental' | 'step' | 'third' | 'other';

/** How a wrong key relates to the note shown. */
export function mistakeKind(shown: string, pressed: string): MistakeKind {
  const note = parseNote(shown);
  const wrong = parseNote(pressed);
  const [right, key] = [keyOf(note), keyOf(wrong)];
  if ((key - right) % 12 === 0) return 'octave';

  const natural = keyOf({ ...note, accidental: 0 });
  const ignoredSign = note.accidental !== 0 && Math.abs(key - natural) <= 1;
  const addedSign = note.accidental === 0 && wrong.accidental !== 0 && Math.abs(key - natural) === 1;
  if (ignoredSign || addedSign) return 'accidental';

  // A black key belongs to the white keys on both sides: count from the nearest.
  const steps = [wrong.step, wrong.step + Math.abs(wrong.accidental)];
  const distance = Math.min(...steps.map((step) => Math.abs(step - note.step)));
  return distance <= 1 ? 'step' : distance === 2 ? 'third' : 'other';
}

export interface Mistakes {
  kinds: { kind: MistakeKind; count: number }[];
  /** Pairs mixed up more than once, most common first. */
  pairs: { shown: string; pressed: string; count: number }[];
}

/** First wrong clicks over the latest notes in a clef. */
export function mistakes(answers: Answer[], clef: Clef, latest = 300): Mistakes {
  const missed: Card[] = toCards(answers)
    .filter((card) => card.clef === clef)
    .slice(-latest)
    .filter((card) => card.wrongKeys.length);
  const kinds = Map.groupBy(missed, (card) => mistakeKind(card.note, card.wrongKeys[0]!));
  const pairs = Map.groupBy(missed, (card) => `${card.note} ${card.wrongKeys[0]}`);
  return {
    kinds: [...kinds].map(([kind, cards]) => ({ kind, count: cards.length })).sort((a, b) => b.count - a.count),
    pairs: [...pairs.values()]
      .filter((cards) => cards.length > 1)
      .map((cards) => ({ shown: cards[0]!.note, pressed: cards[0]!.wrongKeys[0]!, count: cards.length }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3),
  };
}
