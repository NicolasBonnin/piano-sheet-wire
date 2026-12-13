import { noteName, keyName, keyOf, type Clef } from './music';
import {
  NEW_PLANNER,
  pick,
  plan,
  record,
  shown,
  toCards,
  type Model,
  type Pick,
  type Planner,
} from './engine';
import type { Answer } from './session';
import { notePool, type Settings } from './settings';

/** Past this, an answer still counts but its time doesn't: you were probably away. */
export const MAX_ANSWER_MS = 15 * 1000;

/** A session in progress. */
export interface Practice {
  id: number;
  /** False for the first note: there's no telling when you started looking at it. */
  timed: boolean;
  settings: Settings;
  model: Model;
  planner: Planner;
  current: Pick;
  /** Every answer of the session. */
  answers: Answer[];
  /** Answers to the current note. */
  tries: Answer[];
  /** The right key was found, and the next note isn't shown yet. */
  solved: boolean;
  wrongKeys: number[];
  correct: number;
  strikes: number;
}

type Random = () => number;

export function startPractice(
  settings: Settings,
  model: Model,
  now: number,
  random: Random = Math.random,
): Practice {
  const planner = NEW_PLANNER;
  const current = pickFor(settings, model, planner, settings.clef, now, random);
  return {
    id: now,
    timed: false,
    settings,
    model,
    planner: shown(planner, current),
    current,
    answers: [],
    tries: [],
    solved: false,
    wrongKeys: [],
    correct: 0,
    strikes: 0,
  };
}

function pickFor(settings: Settings, model: Model, planner: Planner, clef: Clef, now: number, random: Random) {
  return pick(model, planner, clef, notePool(settings, clef), settings.newNotes, now, random);
}

/** Answers the current note with a piano key. The answer ends up last in `answers`. */
export function pressKey(practice: Practice, key: number, elapsedMs: number, now: number): Practice {
  const { clef, note } = practice.current;
  const correct = key === keyOf(note);
  const wrongKeys =
    correct || practice.wrongKeys.includes(key) ? practice.wrongKeys : [...practice.wrongKeys, key];
  const answer: Answer = {
    timestamp: now,
    clef,
    noteShown: noteName(note),
    keyPressed: keyName(key),
    correct,
    responseMs: practice.timed && elapsedMs <= MAX_ANSWER_MS ? elapsedMs : undefined,
    sessionId: practice.id,
  };
  const next = {
    ...practice,
    answers: [...practice.answers, answer],
    tries: [...practice.tries, answer],
    wrongKeys,
  };
  if (!correct) {
    next.strikes++;
    return next;
  }
  next.correct++;
  next.solved = true;
  return closeCard(next);
}

/** Learns from the current note, even if it was left unsolved after a miss. */
export function closeCard(practice: Practice): Practice {
  const [card] = toCards(practice.tries);
  if (!card) return practice;
  const pool = notePool(practice.settings, practice.current.clef);
  return {
    ...practice,
    tries: [],
    planner: plan(practice.planner, practice.model, card, pool),
    model: record(practice.model, card),
  };
}

/** Shows the next note. */
export function nextNote(practice: Practice, now: number, random: Random = Math.random): Practice {
  const { settings, model, planner } = practice;
  const current = pickFor(settings, model, planner, settings.clef, now, random);
  return {
    ...practice,
    current,
    planner: shown(planner, current),
    timed: practice.timed || practice.solved,
    solved: false,
    wrongKeys: [],
  };
}

export function changeClef(practice: Practice, clef: Clef, now: number, random: Random = Math.random): Practice {
  const closed = closeCard(practice);
  return nextNote({ ...closed, settings: { ...closed.settings, clef } }, now, random);
}
