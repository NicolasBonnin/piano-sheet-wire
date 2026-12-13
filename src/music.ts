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

interface ClefLayout {
  /** Step of the bottom staff line. */
  bottomLine: number;
  /** Lowest and highest steps practised by default: one ledger line each way. */
  defaultRange: [number, number];
  /** The furthest the range can be widened. */
  widestRange: [number, number];
  /** Keys on the piano, as MIDI numbers. Both ends are Cs. */
  firstKey: number;
  lastKey: number;
}

export const CLEFS: Record<Clef, ClefLayout> = {
  // Bottom line E4, notes C4–A5 (up to G3–C6), piano C3–C6.
  treble: { bottomLine: 30, defaultRange: [28, 40], widestRange: [25, 42], firstKey: 48, lastKey: 84 },
  // Bottom line G2, notes E2–C4 (up to C2–E4), piano C2–C5.
  bass: { bottomLine: 18, defaultRange: [16, 28], widestRange: [14, 30], firstKey: 36, lastKey: 72 },
};

/** The piano key that plays a note, as a MIDI number (C4 = 60). */
export function keyOf({ step, accidental }: Note): number {
  return 12 * (Math.floor(step / 7) + 1) + SEMITONES[step % 7]! + accidental;
}

export function noteName({ step, accidental }: Note): string {
  const sign = accidental === 1 ? '#' : accidental === -1 ? 'b' : '';
  return `${LETTERS[step % 7]}${sign}${Math.floor(step / 7)}`;
}

/** Reads a name written by `noteName` or `keyName`. */
export function parseNote(name: string): Note {
  const match = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!match) throw new Error(`Not a note: ${name}`);
  const [, letter, sign, octave] = match;
  return {
    step: Number(octave) * 7 + LETTERS.indexOf(letter!),
    accidental: sign === '#' ? 1 : sign === 'b' ? -1 : 0,
  };
}

export function keyName(key: number): string {
  return `${KEY_NAMES[key % 12]}${Math.floor(key / 12) - 1}`;
}

/** The key with the same name as `key` that's nearest to `target`, within the clef's piano. */
export function nearestOctave(key: number, target: number, clef: Clef): number {
  const { firstKey, lastKey } = CLEFS[clef];
  const nearest = target + ((((key - target) % 12) + 18) % 12) - 6;
  return nearest < firstKey ? nearest + 12 : nearest > lastKey ? nearest - 12 : nearest;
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
