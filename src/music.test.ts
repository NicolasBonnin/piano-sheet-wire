import { describe, expect, it } from 'vitest';
import { keyName, keyOf, ledgerLines, noteName, parseNote as n, staffPosition, type Clef } from './music';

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

it('reads names back', () => {
  for (const name of ['C4', 'F#5', 'Cb4']) expect(noteName(n(name))).toBe(name);
  expect(() => n('H4')).toThrow();
});
