export type Clef = 'treble' | 'bass';
export type Accidental = -1 | 0 | 1;

/** A written note. C♭4 and B3 are different notes that share a piano key. */
export interface Note {
  /** Staff steps from C0, ignoring accidentals: C0 = 0, D0 = 1, C1 = 7. */
  step: number;
  accidental: Accidental;
}

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SEMITONES = [0, 2, 4, 5, 7, 9, 11];
const KEY_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const ACCIDENTALS: Accidental[] = [-1, 0, 1];

interface ClefLayout {
  /** Step of the bottom staff line. */
  bottomLine: number;
  /** Notes the drill asks for: the staff plus one ledger line each way. */
  lowestStep: number;
  highestStep: number;
  /** Keys on the piano, as MIDI numbers. Both ends are Cs. */
  firstKey: number;
  lastKey: number;
}

export const CLEFS: Record<Clef, ClefLayout> = {
  // Bottom line E4, notes C4–A5, piano C3–C6.
  treble: { bottomLine: 30, lowestStep: 28, highestStep: 40, firstKey: 48, lastKey: 84 },
  // Bottom line G2, notes E2–C4, piano C2–C5.
  bass: { bottomLine: 18, lowestStep: 16, highestStep: 28, firstKey: 36, lastKey: 72 },
};

/** The piano key that plays a note, as a MIDI number (C4 = 60). */
export function keyOf({ step, accidental }: Note): number {
  return 12 * (Math.floor(step / 7) + 1) + SEMITONES[step % 7]! + accidental;
}

export function noteName({ step, accidental }: Note): string {
  const sign = accidental === 1 ? '#' : accidental === -1 ? 'b' : '';
  return `${LETTERS[step % 7]}${sign}${Math.floor(step / 7)}`;
}

export function keyName(key: number): string {
  return `${KEY_NAMES[key % 12]}${Math.floor(key / 12) - 1}`;
}

export function isBlackKey(key: number): boolean {
  return KEY_NAMES[key % 12]!.length > 1;
}

/** Staff position: 0 is the bottom line, 1 the space above it, 8 the top line. */
export function staffPosition(note: Note, clef: Clef): number {
  return note.step - CLEFS[clef].bottomLine;
}

/** Positions of the ledger lines a note needs. */
export function ledgerLines(position: number): number[] {
  const lines: number[] = [];
  for (let p = -2; p >= position; p -= 2) lines.push(p);
  for (let p = 10; p <= position; p += 2) lines.push(p);
  return lines;
}

/** Every note the drill can ask for in a clef. */
export function notesFor(clef: Clef): Note[] {
  const { lowestStep, highestStep } = CLEFS[clef];
  const notes: Note[] = [];
  for (let step = lowestStep; step <= highestStep; step++) {
    for (const accidental of ACCIDENTALS) notes.push({ step, accidental });
  }
  return notes;
}

/** A random note that differs from the previous one. */
export function randomNote(clef: Clef, previous?: Note, random = Math.random): Note {
  const choices = notesFor(clef).filter(
    (n) => n.step !== previous?.step || n.accidental !== previous.accidental,
  );
  return choices[Math.floor(random() * choices.length)]!;
}
