import { describe, expect, it } from 'vitest';
import { CLEFS, keyOf, noteName, staffPosition, type Clef } from './music';
import { displayName } from './names';
import { DEFAULT_SETTINGS, notePool, parseSettings, type Settings } from './settings';

const pool = (clef: Clef, changes: Partial<Settings> = {}) =>
  notePool({ ...DEFAULT_SETTINGS, ...changes }, clef).map(noteName);

describe('names', () => {
  it('uses Do Re Mi unless asked for letters', () => {
    expect(DEFAULT_SETTINGS.names).toBe('solfege');
    expect(['C4', 'D4', 'E4', 'F#4', 'G4', 'A4', 'Bb4'].map((n) => displayName(n, 'solfege'))).toEqual([
      ...['Do4', 'Re4', 'Mi4', 'Fa♯4', 'Sol4', 'La4', 'Si♭4'],
    ]);
    expect(displayName('Bb4', 'letters')).toBe('B♭4');
  });
});

describe('parseSettings', () => {
  it('falls back to the defaults', () => {
    for (const json of [null, '', 'nope', '[]', '3', 'null', '{"clef":"alto","range":{"treble":[0,99]}}']) {
      expect(parseSettings(json)).toEqual(DEFAULT_SETTINGS);
    }
  });

  it('reads back what was saved', () => {
    const settings: Settings = {
      clef: 'bass',
      names: 'letters',
      range: { treble: [25, 42], bass: [18, 20] },
      accidentals: true,
      positions: 'lines',
      newNotes: 'all',
      requireOctave: { phone: true, desktop: false },
      next: 'immediate',
    };
    expect(parseSettings(JSON.stringify(settings))).toEqual(settings);
  });

  it('replaces an octave setting from before phones had their own', () => {
    for (const requireOctave of [true, false]) {
      expect(parseSettings(JSON.stringify({ requireOctave }))).toEqual(DEFAULT_SETTINGS);
    }
  });
});

describe('notePool', () => {
  it.each<[Clef, string, string]>([
    ['treble', 'C4', 'A5'],
    ['bass', 'E2', 'C4'],
  ])('covers the default %s range, %s to %s', (clef, low, high) => {
    const naturals = notePool(DEFAULT_SETTINGS, clef);
    expect(naturals).toHaveLength(13);
    const sorted = naturals.toSorted((a, b) => a.step - b.step).map(noteName);
    expect([sorted[0], sorted.at(-1)]).toEqual([low, high]);
    expect(pool(clef, { accidentals: true })).toHaveLength(39);
  });

  it('starts from landmarks and brings sharps and flats last', () => {
    expect(pool('treble').slice(0, 5)).toEqual(['C4', 'G4', 'C5', 'F5', 'E4']);
    expect(pool('bass').slice(0, 3)).toEqual(['C4', 'F3', 'C3']);
    const withAccidentals = pool('treble', { accidentals: true });
    expect(withAccidentals.slice(0, 13).every((n) => n.length === 2)).toBe(true);
    expect(withAccidentals.slice(13, 15)).toEqual(expect.arrayContaining(['F#4', 'F#5']));
  });

  it('can keep to lines or spaces', () => {
    for (const [positions, remainder] of [['lines', 0], ['spaces', 1]] as const) {
      const notes = notePool({ ...DEFAULT_SETTINGS, accidentals: true, positions }, 'treble');
      expect(notes.every((n) => Math.abs(staffPosition(n, 'treble') % 2) === remainder)).toBe(true);
    }
  });

  it('never leaves the piano, even at the widest range', () => {
    const range = { treble: CLEFS.treble.widestRange, bass: CLEFS.bass.widestRange };
    for (const clef of ['treble', 'bass'] as const) {
      const keys = notePool({ ...DEFAULT_SETTINGS, accidentals: true, range }, clef).map(keyOf);
      expect(Math.min(...keys)).toBeGreaterThanOrEqual(CLEFS[clef].firstKey);
      expect(Math.max(...keys)).toBeLessThanOrEqual(CLEFS[clef].lastKey);
    }
  });
});
