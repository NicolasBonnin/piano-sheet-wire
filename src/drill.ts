import { keyOf, randomNote, type Clef, type Note } from './music';

export interface Drill {
  clef: Clef;
  note: Note;
  /** Keys tried and missed on the current note. */
  wrongKeys: number[];
  correct: number;
  strikes: number;
}

export function startDrill(clef: Clef, random = Math.random): Drill {
  return { clef, note: randomNote(clef, undefined, random), wrongKeys: [], correct: 0, strikes: 0 };
}

/** Answers with a piano key. The note only changes once the right key is found. */
export function pressKey(drill: Drill, key: number, random = Math.random): Drill {
  if (key === keyOf(drill.note)) {
    return {
      ...drill,
      note: randomNote(drill.clef, drill.note, random),
      wrongKeys: [],
      correct: drill.correct + 1,
    };
  }
  return {
    ...drill,
    wrongKeys: drill.wrongKeys.includes(key) ? drill.wrongKeys : [...drill.wrongKeys, key],
    strikes: drill.strikes + 1,
  };
}

/** Changes clef with a new note. The score carries on. */
export function switchClef(drill: Drill, clef: Clef, random = Math.random): Drill {
  if (clef === drill.clef) return drill;
  return { ...drill, clef, note: randomNote(clef, undefined, random), wrongKeys: [] };
}
