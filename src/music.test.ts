import { describe, expect, it } from 'vitest';
import {
  CLEFS,
  keyName,
  keyOf,
  ledgerLines,
  nearestOctave,
  noteName,
  parseNote as n,
  staffPosition,
  type Clef,
} from './music';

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

describe('nearestOctave', () => {
  it.each<[string, string, Clef, string]>([
    ['C4', 'C5', 'treble', 'C5'],
    ['B4', 'C4', 'treble', 'B3'],
    ['C4', 'A5', 'treble', 'C6'],
    ['E4', 'G2', 'bass', 'E2'],
    // Past either end of the piano, it's the nearest one that exists.
    ['D4', 'C6', 'treble', 'D5'],
    ['B4', 'C2', 'bass', 'B2'],
  ])('reads %s as an answer to %s in %s clef as %s', (pressed, shown, clef, expected) =>
    expect(keyName(nearestOctave(keyOf(n(pressed)), keyOf(n(shown)), clef))).toBe(expected),
  );

  it('keeps the name of the key and stays on the piano', () => {
    for (const clef of ['treble', 'bass'] as const) {
      const { firstKey, lastKey } = CLEFS[clef];
      for (let target = firstKey; target <= lastKey; target++) {
        for (let key = 60; key < 72; key++) {
          const nearest = nearestOctave(key, target, clef);
          expect(nearest % 12).toBe(key % 12);
          expect(nearest).toBeGreaterThanOrEqual(firstKey);
          expect(nearest).toBeLessThanOrEqual(lastKey);
        }
      }
    }
  });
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

it('reads names back', () => {
  for (const name of ['C4', 'F#5', 'Cb4']) expect(noteName(n(name))).toBe(name);
  expect(() => n('H4')).toThrow();
});
