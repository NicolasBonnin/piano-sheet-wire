import { CLEFS, noteName, type Clef } from './music';
import { displayName } from './names';
import { notePool, type Settings } from './settings';

interface Props {
  settings: Settings;
  onChange: (changes: Partial<Settings>) => void;
}

export function SettingsView({ settings, onChange }: Props) {
  return (
    <div className="page settings">
      <Choice
        label="Note names"
        value={settings.names}
        options={[
          ['solfege', 'Do Re Mi'],
          ['letters', 'C D E'],
        ]}
        onChange={(names) => onChange({ names })}
      />
      <Choice
        label="New notes"
        hint={
          settings.newNotes === 'gradual'
            ? 'Notes join in as you get better, landmarks first.'
            : 'The whole range is in play from the start.'
        }
        value={settings.newNotes}
        options={[
          ['gradual', 'As I improve'],
          ['all', 'All at once'],
        ]}
        onChange={(newNotes) => onChange({ newNotes })}
      />
      <Choice
        label="Sharps and flats"
        value={settings.accidentals}
        options={[
          [true, 'On'],
          [false, 'Off'],
        ]}
        onChange={(accidentals) => onChange({ accidentals })}
      />
      <Choice
        label="Positions"
        value={settings.positions}
        options={[
          ['both', 'Both'],
          ['lines', 'Lines'],
          ['spaces', 'Spaces'],
        ]}
        onChange={(positions) => onChange({ positions })}
      />
      <RangeSetting clef="treble" label="Treble range" settings={settings} onChange={onChange} />
      <RangeSetting clef="bass" label="Bass range" settings={settings} onChange={onChange} />
      <Choice
        label="Next note"
        value={settings.next}
        options={[
          ['immediate', 'Right away'],
          ['afterSound', 'After the sound'],
        ]}
        onChange={(next) => onChange({ next })}
      />
    </div>
  );
}

interface ChoiceProps<T> {
  label: string;
  hint?: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}

function Choice<T extends string | boolean>({ label, hint, value, options, onChange }: ChoiceProps<T>) {
  return (
    <div className="setting">
      <div>
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </div>
      <div className="segments" role="group" aria-label={label}>
        {options.map(([option, text]) => (
          <button
            key={String(option)}
            type="button"
            aria-pressed={option === value}
            onClick={() => onChange(option)}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function RangeSetting({ clef, label, settings, onChange }: Props & { clef: Clef; label: string }) {
  const [low, high] = settings.range[clef];
  const [lowest, highest] = CLEFS[clef].widestRange;
  const count = notePool(settings, clef).length;
  const change = (range: [number, number]) => onChange({ range: { ...settings.range, [clef]: range } });

  const select = (name: string, value: number, from: number, to: number, pick: (step: number) => void) => (
    <select aria-label={`${label}, ${name} note`} value={value} onChange={(e) => pick(Number(e.target.value))}>
      {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((step) => (
        <option key={step} value={step}>
          {displayName(noteName({ step, accidental: 0 }), settings.names)}
        </option>
      ))}
    </select>
  );

  return (
    <div className="setting">
      <div>
        <span>{label}</span>
        <small>{count === 1 ? '1 note' : `${count} notes`}</small>
      </div>
      <div className="range">
        {select('lowest', low, lowest, high, (step) => change([step, high]))}
        <span>to</span>
        {select('highest', high, low, highest, (step) => change([low, step]))}
      </div>
    </div>
  );
}
