import { useEffect, useState } from 'react';
import type { Reason } from './engine';
import { Keyboard } from './Keyboard';
import { CLEFS, keyOf, type Clef } from './music';
import { loadPiano, playKey } from './piano';
import { ProgressView } from './ProgressView';
import { seconds } from './format';
import { SessionPanel } from './SessionPanel';
import { loadSettings, notePool, saveSettings, type Settings } from './settings';
import { SettingsView } from './SettingsView';
import { Staff } from './Staff';
import { usePractice } from './usePractice';

const CLEF_OPTIONS: { clef: Clef; label: string }[] = [
  { clef: 'treble', label: 'Treble' },
  { clef: 'bass', label: 'Bass' },
];

const REASONS: Record<Reason, string | undefined> = {
  new: 'New note',
  comeback: 'Back again',
  mixUp: 'Mix-up check',
  review: 'Memory test',
  practice: undefined,
};

const RIGHT_KEY_MS = 400;

type View = 'practice' | 'progress' | 'settings';

export function App() {
  const [view, setView] = useState<View>('practice');
  const [settings, setSettings] = useState(loadSettings);
  const { log, model, practice, endedIdle, saveFailed, start, end, press } = usePractice(settings);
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

  function pressPiano(key: number) {
    playKey(key);
    if (practice && !practice.solved && key === keyOf(practice.current.note)) setRightKey({ key });
    press(key);
  }

  const { firstKey, lastKey } = CLEFS[settings.clef];
  const last = practice?.last;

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
        {practice ? (
          <div className="actions">
            <p className="score">
              <span className="correct" aria-label={`${practice.correct} correct`}>
                ✓ {practice.correct}
              </span>
              <span className="strikes" aria-label={`${practice.strikes} strikes`}>
                ✗ {practice.strikes}
              </span>
            </p>
            <button type="button" className="plain" onClick={() => end()}>
              End
            </button>
          </div>
        ) : view === 'practice' ? (
          <nav className="actions">
            <button type="button" className="plain" onClick={() => setView('progress')}>
              Progress
            </button>
            <button type="button" className="plain" onClick={() => setView('settings')}>
              Settings
            </button>
          </nav>
        ) : (
          <button type="button" className="plain" onClick={() => setView('practice')}>
            Back
          </button>
        )}
      </header>

      {view === 'settings' && <SettingsView settings={settings} onChange={changeSettings} />}
      {view === 'progress' && <ProgressView settings={settings} log={log ?? []} model={model} />}
      {view === 'practice' && (
        <>
          <div className="stage">
            {practice ? (
              <>
                <p className="cue">
                  <span className="reason">{REASONS[practice.current.reason]}</span>
                  <span>
                    {last && (
                      <b className={last.outcome}>
                        {last.outcome === 'missed' ? 'Missed' : seconds(last.ms)}
                        {last.outcome === 'fast' && ' · fast'}
                        {last.outcome === 'slow' && ' · slow'}
                      </b>
                    )}{' '}
                    Target {seconds(practice.model.targetMs[settings.clef])}
                  </span>
                </p>
                <Staff clef={practice.current.clef} note={practice.current.note} />
              </>
            ) : (
              <SessionPanel
                log={log}
                settings={settings}
                title={
                  endedIdle === undefined
                    ? 'Last session'
                    : endedIdle
                      ? 'Session ended after 2 minutes without an answer'
                      : 'Session summary'
                }
                canStart={notePool(settings, settings.clef).length > 1}
                onStart={start}
              />
            )}
          </div>
          <Keyboard
            firstKey={firstKey}
            lastKey={lastKey}
            names={settings.names}
            wrongKeys={practice?.wrongKeys ?? []}
            rightKey={rightKey?.key}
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
