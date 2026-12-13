import { useEffect, useState } from 'react';
import { downloadCsv } from './csv';
import type { Reason } from './engine';
import { Keyboard } from './Keyboard';
import { CLEFS, keyOf, nearestOctave, type Clef } from './music';
import { loadPiano, playKey } from './piano';
import { ProgressView } from './ProgressView';
import { loadSettings, saveSettings, type Settings } from './settings';
import { SettingsView } from './SettingsView';
import { Staff } from './Staff';
import { useDevice } from './useDevice';
import { usePractice } from './usePractice';

const CLEF_OPTIONS: { clef: Clef; label: string }[] = [
  { clef: 'treble', label: 'Treble' },
  { clef: 'bass', label: 'Bass' },
];

const REASONS: Record<Reason, string | undefined> = {
  new: undefined,
  comeback: undefined,
  mixUp: 'Mix-up check',
  review: 'Memory test',
  practice: undefined,
};

const RIGHT_KEY_MS = 400;

/** The piano when any octave is right: C4 to B4, standing for them all. */
const ONE_OCTAVE = { firstKey: 60, lastKey: 71 };

type View = 'practice' | 'progress' | 'settings';

export function App() {
  const [view, setView] = useState<View>('practice');
  const [settings, setSettings] = useState(loadSettings);
  const { log, model, practice, canPlay, saveFailed, end, press, reset } = usePractice(
    settings,
    view === 'practice',
  );
  // An object, so that hitting the same key twice restarts the timer.
  const [rightKey, setRightKey] = useState<{ key: number }>();
  const [soundFailed, setSoundFailed] = useState(false);

  useEffect(() => {
    loadPiano().catch((error: unknown) => {
      console.error('Could not load the piano sound', error);
      setSoundFailed(true);
    });
  }, []);

  useEffect(() => saveSettings(settings), [settings]);

  useEffect(() => {
    if (!rightKey) return;
    const timer = setTimeout(() => setRightKey(undefined), RIGHT_KEY_MS);
    return () => clearTimeout(timer);
  }, [rightKey]);

  function changeSettings(changes: Partial<Settings>) {
    setSettings((current) => ({ ...current, ...changes }));
  }

  /** Leaving the piano ends the session. */
  function open(next: View) {
    if (next !== 'practice') end();
    setView(next);
  }

  const requireOctave = settings.requireOctave[useDevice()];
  const { firstKey, lastKey } = requireOctave ? CLEFS[settings.clef] : ONE_OCTAVE;
  /** Where a key is on the piano on screen. */
  const onPiano = (key: number) => (requireOctave ? key : firstKey + (key % 12));

  function pressPiano(pianoKey: number) {
    const key =
      practice && !requireOctave
        ? nearestOctave(pianoKey, keyOf(practice.current.note), practice.current.clef)
        : pianoKey;
    playKey(key);
    if (practice && !practice.solved && key === keyOf(practice.current.note)) setRightKey({ key });
    press(key);
  }

  return (
    <main className="card">
      <header>
        {view === 'settings' ? (
          <h1>Settings</h1>
        ) : (
          <div className="segments" role="group" aria-label="Clef">
            {CLEF_OPTIONS.map(({ clef, label }) => (
              <button
                key={clef}
                type="button"
                aria-pressed={clef === settings.clef}
                onClick={() => changeSettings({ clef })}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {view === 'practice' ? (
          <nav className="actions">
            <button type="button" className="plain" onClick={() => open('progress')}>
              Progress
            </button>
            <button type="button" className="plain" onClick={() => open('settings')}>
              Settings
            </button>
          </nav>
        ) : (
          <button type="button" className="plain" onClick={() => open('practice')}>
            Back
          </button>
        )}
      </header>

      {view === 'settings' && (
        <SettingsView
          settings={settings}
          onChange={changeSettings}
          hasProgress={Boolean(log?.length)}
          onReset={reset}
          onExport={() => downloadCsv(log ?? [])}
        />
      )}
      {view === 'progress' && <ProgressView settings={settings} log={log ?? []} model={model} />}
      {view === 'practice' && (
        <>
          <div className="stage">
            {practice ? (
              <>
                <p className="cue">
                  <span className="reason">{REASONS[practice.current.reason]}</span>
                  <span className="score">
                    <span className="correct" aria-label={`${practice.correct} correct`}>
                      ✓ {practice.correct}
                    </span>
                    <span className="strikes" aria-label={`${practice.strikes} strikes`}>
                      ✗ {practice.strikes}
                    </span>
                  </span>
                </p>
                <Staff clef={practice.current.clef} note={practice.current.note} />
              </>
            ) : (
              !canPlay && <p className="hint">This range has too few notes. Widen it in Settings.</p>
            )}
          </div>
          <Keyboard
            firstKey={firstKey}
            lastKey={lastKey}
            names={settings.names}
            showOctaves={requireOctave}
            wrongKeys={(practice?.wrongKeys ?? []).map(onPiano)}
            rightKey={rightKey && onPiano(rightKey.key)}
            onPress={pressPiano}
          />
        </>
      )}

      <footer>
        {soundFailed && <span role="status">Some piano sounds didn’t load. Reload to try again.</span>}
        {saveFailed && <span role="status">Some answers couldn’t be saved in this browser.</span>}
        <a href="./credits.txt">Piano sound by Alexander Holm (CC BY 3.0) · Credits</a>
      </footer>
    </main>
  );
}
