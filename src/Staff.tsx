import { fClef, flat, gClef, sharp, wholeNote } from './glyphs';
import { ledgerLines, staffPosition, type Clef, type Note } from './music';

// Units: one staff space = 10, the same scale as the glyphs.
const WIDTH = 232;
const HEIGHT = 120;
const BOTTOM_LINE = 80;
const NOTE_X = 128;
const NOTE_WIDTH = 16.88;
const LEDGER_OVERHANG = 4.5;
const ACCIDENTAL_X = { flat: NOTE_X - 14, sharp: NOTE_X - 15 };

const yOf = (position: number) => BOTTOM_LINE - position * 5;

// Each clef glyph sits on the line it names: G (position 2) or F (position 6).
const CLEF_GLYPHS = {
  treble: { path: gClef, position: 2 },
  bass: { path: fClef, position: 6 },
};

export function Staff({ clef, note }: { clef: Clef; note: Note }) {
  const position = staffPosition(note, clef);
  const y = yOf(position);
  const clefGlyph = CLEF_GLYPHS[clef];

  return (
    <svg className="staff" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={`One note in ${clef} clef`}>
      <g className="staff-lines">
        {[0, 2, 4, 6, 8].map((p) => (
          <line key={p} x1={0} x2={WIDTH} y1={yOf(p)} y2={yOf(p)} />
        ))}
        {ledgerLines(position).map((p) => (
          <line
            key={p}
            x1={NOTE_X - LEDGER_OVERHANG}
            x2={NOTE_X + NOTE_WIDTH + LEDGER_OVERHANG}
            y1={yOf(p)}
            y2={yOf(p)}
          />
        ))}
      </g>
      <path d={clefGlyph.path} transform={`translate(0 ${yOf(clefGlyph.position)})`} />
      {note.accidental === -1 && <path d={flat} transform={`translate(${ACCIDENTAL_X.flat} ${y})`} />}
      {note.accidental === 1 && <path d={sharp} transform={`translate(${ACCIDENTAL_X.sharp} ${y})`} />}
      <path d={wholeNote} transform={`translate(${NOTE_X} ${y})`} />
    </svg>
  );
}
