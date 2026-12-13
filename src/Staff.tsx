import type { ReactNode } from 'react';
import { fClef, flat, gClef, sharp, wholeNote } from './glyphs';
import { ledgerLines, staffPosition, type Clef, type Note } from './music';

// Units: one staff space = 10, the same scale as the glyphs.
export const WIDTH = 232;
const HEIGHT = 120;
const BOTTOM_LINE = 80;
const NOTE_X = 128;
const NOTE_WIDTH = 16.88;
const LEDGER_OVERHANG = 4.5;
const ACCIDENTAL_X = { flat: NOTE_X - 14, sharp: NOTE_X - 15 };

export const yOf = (position: number) => BOTTOM_LINE - position * 5;

// Each clef glyph sits on the line it names: G (position 2) or F (position 6).
const CLEF_GLYPHS = {
  treble: { path: gClef, position: 2 },
  bass: { path: fClef, position: 6 },
};

/** The five lines and the clef, with whatever notes go on them. */
export function StaffFrame({ clef, label, children }: { clef: Clef; label: string; children: ReactNode }) {
  const glyph = CLEF_GLYPHS[clef];
  return (
    <svg className="staff" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="group" aria-label={label}>
      <g className="staff-lines">
        {[0, 2, 4, 6, 8].map((p) => (
          <line key={p} x1={0} x2={WIDTH} y1={yOf(p)} y2={yOf(p)} />
        ))}
      </g>
      <path d={glyph.path} transform={`translate(0 ${yOf(glyph.position)})`} />
      {children}
    </svg>
  );
}

/** Ledger lines for a note that spans from x to x + width. */
export function Ledgers({ position, x, width }: { position: number; x: number; width: number }) {
  return (
    <g className="staff-lines">
      {ledgerLines(position).map((p) => (
        <line key={p} x1={x} x2={x + width} y1={yOf(p)} y2={yOf(p)} />
      ))}
    </g>
  );
}

export function Staff({ clef, note }: { clef: Clef; note: Note }) {
  const position = staffPosition(note, clef);
  const y = yOf(position);

  return (
    <StaffFrame clef={clef} label={`One note in ${clef} clef`}>
      <Ledgers position={position} x={NOTE_X - LEDGER_OVERHANG} width={NOTE_WIDTH + 2 * LEDGER_OVERHANG} />
      {note.accidental === -1 && <path d={flat} transform={`translate(${ACCIDENTAL_X.flat} ${y})`} />}
      {note.accidental === 1 && <path d={sharp} transform={`translate(${ACCIDENTAL_X.sharp} ${y})`} />}
      <path className="note" d={wholeNote} transform={`translate(${NOTE_X} ${y})`} />
    </StaffFrame>
  );
}
