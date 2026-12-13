import type { Clef } from './music';
import { average, median } from './numbers';

/** One answer attempt, right or wrong, as it's saved. */
export interface Answer {
  timestamp: number;
  clef: Clef;
  /** The written note, such as Fb5. */
  noteShown: string;
  /** The piano key, such as E5. */
  keyPressed: string;
  correct: boolean;
  /** Time since the note appeared. For a miss, up to that miss. */
  responseMs: number;
  /** When the session started, which also identifies it. */
  sessionId: number;
}

export interface SlowNote {
  clef: Clef;
  note: string;
  averageMs: number;
}

export interface Summary {
  correct: number;
  strikes: number;
  /** Share of all answers that were right, from 0 to 1. */
  accuracy: number;
  /** Times only count right answers. Undefined if there were none. */
  averageMs: number | undefined;
  medianMs: number | undefined;
  /** Slowest first. */
  slowest: SlowNote[];
}

const SLOWEST_COUNT = 5;

/** Sums up a session. Expects at least one answer. */
export function summarize(answers: Answer[]): Summary {
  const right = answers.filter((a) => a.correct);
  const times = right.map((a) => a.responseMs);
  // The same written note in the other clef is a different thing to read.
  const byNote = Map.groupBy(right, (a) => `${a.clef} ${a.noteShown}`);

  return {
    correct: right.length,
    strikes: answers.length - right.length,
    accuracy: right.length / answers.length,
    averageMs: times.length ? average(times) : undefined,
    medianMs: times.length ? median(times) : undefined,
    slowest: [...byNote.values()]
      .map((group) => ({
        clef: group[0]!.clef,
        note: group[0]!.noteShown,
        averageMs: average(group.map((a) => a.responseMs)),
      }))
      .sort((a, b) => b.averageMs - a.averageMs)
      .slice(0, SLOWEST_COUNT),
  };
}
