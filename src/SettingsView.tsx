import { useState } from 'react';
import { CLEFS, noteName, type Clef } from './music';
import { displayName } from './names';
import { notePool, type Settings } from './settings';
import { useDevice } from './useDevice';

interface Props {
  settings: Settings;
  onChange: (changes: Partial<Settings>) => void;
}

interface ResetProps {
  hasProgress: boolean;
  onReset: () => Promise<void>;
}

interface ExportProps {
  onExport: () => void;
}

export function SettingsView({
  settings,
  onChange,
  hasProgress,
  onReset,
  onExport,
}: Props & ResetProps & ExportProps) {
  const device = useDevice();
  const requireOctave = settings.requireOctave[device];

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
        label="Require octave"
        hint={
          requireOctave
            ? 'Three octaves of piano. Only the exact key is right.'
            : 'One octave of piano. The right note counts in any octave.'
        }
        value={requireOctave}
        options={[
          [true, 'On'],
          [false, 'Off'],
        ]}
        onChange={(on) => onChange({ requireOctave: { ...settings.requireOctave, [device]: on } })}
      />
      <Choice
        label="Next note"
        value={settings.next}
        options={[
          ['immediate', 'Right away'],
          ['afterSound', 'After the sound'],
        ]}
        onChange={(next) => onChange({ next })}
      />
      <div className="setting">
        <div>
          <span>Export answers</span>
          <small>Every answer in both clefs, as a CSV file.</small>
        </div>
        <button type="button" className="plain" disabled={!hasProgress} onClick={onExport}>
          Download
        </button>
      </div>
      <ResetSetting hasProgress={hasProgress} onReset={onReset} />
    </div>
  );
}

function ResetSetting({ hasProgress, onReset }: ResetProps) {
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);

  function erase() {
    setAsking(false);
    setFailed(false);
    onReset().catch((error: unknown) => {
      console.error('Could not erase the answers', error);
      setFailed(true);
    });
  }

  return (
    <div className="setting">
      <div>
        <span>Reset progress</span>
        <small role="status">
          {failed
            ? 'Your progress couldn’t be erased. Try again.'
            : !hasProgress
              ? 'There’s no progress to erase.'
              : asking
                ? 'Erase every answer in both clefs? This can’t be undone.'
                : 'Start over from zero, in both clefs. Your settings stay.'}
        </small>
      </div>
      {asking ? (
        <div className="actions">
          <button type="button" className="plain" autoFocus onClick={() => setAsking(false)}>
            Cancel
          </button>
          <button type="button" className="plain danger" onClick={erase}>
            Erase everything
          </button>
        </div>
      ) : (
        <button type="button" className="plain" disabled={!hasProgress} onClick={() => setAsking(true)}>
          Reset…
        </button>
      )}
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
