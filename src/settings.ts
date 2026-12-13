import { CLEFS, keyOf, noteName, staffPosition, type Accidental, type Clef, type Note } from './music';
import type { NoteNames } from './names';

export type Device = 'phone' | 'desktop';

export interface Settings {
  clef: Clef;
  names: NoteNames;
  /** Lowest and highest staff steps to practise in each clef. */
  range: Record<Clef, [number, number]>;
  accidentals: boolean;
  positions: 'both' | 'lines' | 'spaces';
  /** Bring notes in as you improve, or use the whole range from the start. */
  newNotes: 'gradual' | 'all';
  /** Off: one octave of piano, and any octave is right. */
  requireOctave: Record<Device, boolean>;
  next: 'immediate' | 'afterSound';
}

export const DEFAULT_SETTINGS: Settings = {
  clef: 'treble',
  names: 'solfege',
  range: { treble: CLEFS.treble.defaultRange, bass: CLEFS.bass.defaultRange },
  accidentals: false,
  positions: 'both',
  newNotes: 'gradual',
  // Three octaves don't fit a phone held upright.
  requireOctave: { phone: false, desktop: true },
  next: 'afterSound',
};

const STORAGE_KEY = 'piano-sheet-wire.settings';

const oneOf = <T>(value: unknown, options: T[], fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;

function readRange(value: unknown, clef: Clef): [number, number] {
  const { defaultRange, widestRange } = CLEFS[clef];
  if (!Array.isArray(value)) return defaultRange;
  const [low, high] = value as unknown[];
  const valid =
    Number.isInteger(low) &&
    Number.isInteger(high) &&
    (low as number) >= widestRange[0] &&
    (high as number) <= widestRange[1] &&
    (low as number) <= (high as number);
  return valid ? [low as number, high as number] : defaultRange;
}

/** Reads saved settings, replacing anything missing or invalid with its default. */
export function parseSettings(json: string | null): Settings {
  let saved: Record<string, unknown> = {};
  try {
    const value: unknown = JSON.parse(json ?? '{}');
    if (value && typeof value === 'object') saved = value as Record<string, unknown>;
  } catch {
    // Unreadable settings are as good as none.
  }
  const range = (saved.range ?? {}) as Partial<Record<Clef, unknown>>;
  const octave = (saved.requireOctave ?? {}) as Partial<Record<Device, unknown>>;
  const d = DEFAULT_SETTINGS;
  return {
    clef: oneOf(saved.clef, ['treble', 'bass'], d.clef),
    names: oneOf(saved.names, ['solfege', 'letters'], d.names),
    range: { treble: readRange(range.treble, 'treble'), bass: readRange(range.bass, 'bass') },
    accidentals: oneOf(saved.accidentals, [true, false], d.accidentals),
    positions: oneOf(saved.positions, ['both', 'lines', 'spaces'], d.positions),
    newNotes: oneOf(saved.newNotes, ['gradual', 'all'], d.newNotes),
    requireOctave: {
      phone: oneOf(octave.phone, [true, false], d.requireOctave.phone),
      desktop: oneOf(octave.desktop, [true, false], d.requireOctave.desktop),
    },
    next: oneOf(saved.next, ['immediate', 'afterSound'], d.next),
  };
}

export function loadSettings(): Settings {
  try {
    return parseSettings(localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error('Could not save the settings', error);
  }
}

// The order new notes are brought in. First the landmarks the other notes are
// read from: middle C, the line each clef names, and points spread over the staff.
const LANDMARKS: Record<Clef, number[]> = {
  treble: [28, 32, 35, 38, 30], // C4 G4 C5 F5 E4
  bass: [28, 24, 21, 18, 26], // C4 F3 C3 G2 A3
};

// Then sharps and flats, the ones met most in real music first.
const ACCIDENTAL_ORDER = [
  ...['F#', 'Bb', 'C#', 'Eb', 'G#', 'Ab', 'D#', 'Db', 'A#', 'Gb'],
  ...['E#', 'Cb', 'B#', 'Fb'],
];

/** The notes to practise, in the order they're brought in. */
export function notePool(settings: Settings, clef: Clef): Note[] {
  const { bottomLine, firstKey, lastKey } = CLEFS[clef];
  const [low, high] = settings.range[clef];
  const landmarks = LANDMARKS[clef];
  const middleLine = bottomLine + 4;

  const steps: number[] = [];
  for (let step = low; step <= high; step++) {
    const onLine = staffPosition({ step, accidental: 0 }, clef) % 2 === 0;
    if (settings.positions === 'both' || (settings.positions === 'lines') === onLine) steps.push(step);
  }
  // After the landmarks, work outwards from the middle of the staff.
  const rank = (step: number) => {
    const landmark = landmarks.indexOf(step);
    return landmark >= 0 ? landmark : landmarks.length + Math.abs(step - middleLine);
  };
  steps.sort((a, b) => rank(a) - rank(b));

  const withAccidental = (accidental: Accidental) => steps.map((step) => ({ step, accidental }));
  const notes: Note[] = withAccidental(0);
  if (settings.accidentals) {
    const order = (note: Note) => ACCIDENTAL_ORDER.indexOf(noteName(note).slice(0, -1));
    notes.push(...[...withAccidental(1), ...withAccidental(-1)].sort((a, b) => order(a) - order(b)));
  }
  return notes.filter((note) => keyOf(note) >= firstKey && keyOf(note) <= lastKey);
}
