import { describe, expect, it } from 'vitest';
import {
  CLEFS,
  keyName,
  keyOf,
  ledgerLines,
  noteName,
  notesFor,
  randomNote,
  staffPosition,
  type Accidental,
  type Clef,
  type Note,
} from './music';

const n = (name: string): Note => {
  const [, letter, sign, octave] = /^([A-G])([#b]?)(\d)$/.exec(name)!;
  const accidental: Accidental = sign === '#' ? 1 : sign === 'b' ? -1 : 0;
  return { step: Number(octave) * 7 + 'CDEFGAB'.indexOf(letter!), accidental };
};
const CLEF_NAMES: Clef[] = ['treble', 'bass'];

describe('keyOf', () => {
  it.each([
    ['C4', 60],
    ['A4', 69],
    ['C3', 48],
    ['F#5', 78],
  ])('%s is key %i', (name, key) => expect(keyOf(n(name))).toBe(key));

  it.each([
    ['Cb4', 'B3'],
    ['B#3', 'C4'],
    ['Fb5', 'E5'],
    ['E#4', 'F4'],
    ['Db4', 'C#4'],
  ])('%s shares a key with %s', (a, b) => expect(keyOf(n(a))).toBe(keyOf(n(b))));

  it('tells octaves apart', () => expect(keyOf(n('C4'))).not.toBe(keyOf(n('C5'))));
});

it('names notes and keys', () => {
  expect(noteName(n('Cb4'))).toBe('Cb4');
  expect(keyName(60)).toBe('C4');
  expect(keyName(59)).toBe('B3');
});

describe('staff layout', () => {
  it.each<[string, Clef, number]>([
    ['E4', 'treble', 0],
    ['G4', 'treble', 2],
    ['F5', 'treble', 8],
    ['C4', 'treble', -2],
    ['G2', 'bass', 0],
    ['F3', 'bass', 6],
    ['A3', 'bass', 8],
    ['C4', 'bass', 10],
  ])('%s in %s clef sits at %i', (name, clef, position) =>
    expect(staffPosition(n(name), clef)).toBe(position),
  );

  it('adds ledger lines only outside the staff', () => {
    expect(ledgerLines(-1)).toEqual([]);
    expect(ledgerLines(9)).toEqual([]);
    expect(ledgerLines(-2)).toEqual([-2]);
    expect(ledgerLines(-5)).toEqual([-2, -4]);
    expect(ledgerLines(10)).toEqual([10]);
  });
});

describe.each(CLEF_NAMES)('%s notes', (clef) => {
  it('all have a key on the piano', () => {
    const { firstKey, lastKey } = CLEFS[clef];
    for (const note of notesFor(clef)) {
      expect(keyOf(note)).toBeGreaterThanOrEqual(firstKey);
      expect(keyOf(note)).toBeLessThanOrEqual(lastKey);
    }
  });

  it('never repeat, and can all come up', () => {
    const all = notesFor(clef);
    for (const previous of all) {
      const seen = new Set<string>();
      for (let i = 0; i < all.length - 1; i++) {
        seen.add(noteName(randomNote(clef, previous, () => i / (all.length - 1))));
      }
      expect(seen.size).toBe(all.length - 1);
      expect(seen).not.toContain(noteName(previous));
    }
  });
});

it('covers the agreed ranges', () => {
  const ends = (clef: Clef) => {
    const naturals = notesFor(clef).filter((note) => note.accidental === 0);
    return [noteName(naturals[0]!), noteName(naturals.at(-1)!)];
  };
  expect(ends('treble')).toEqual(['C4', 'A5']);
  expect(ends('bass')).toEqual(['E2', 'C4']);
});
