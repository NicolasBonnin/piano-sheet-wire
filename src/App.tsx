import { useEffect, useState } from 'react';
import { pressKey, startDrill, switchClef } from './drill';
import { Keyboard } from './Keyboard';
import { CLEFS, keyOf, type Clef } from './music';
import { loadPiano, playKey } from './piano';
import { Staff } from './Staff';

const CLEF_OPTIONS: { clef: Clef; label: string }[] = [
  { clef: 'treble', label: 'Treble' },
  { clef: 'bass', label: 'Bass' },
];

const RIGHT_KEY_MS = 400;

export function App() {
  const [drill, setDrill] = useState(() => startDrill('treble'));
  // An object, so that hitting the same key twice restarts the timer.
  const [rightKey, setRightKey] = useState<{ key: number }>();
  const [soundFailed, setSoundFailed] = useState(false);

  useEffect(() => {
    loadPiano().catch((error: unknown) => {
      console.error('Could not load the piano sound', error);
      setSoundFailed(true);
    });
  }, []);

  useEffect(() => {
    if (!rightKey) return;
    const timer = setTimeout(() => setRightKey(undefined), RIGHT_KEY_MS);
    return () => clearTimeout(timer);
  }, [rightKey]);

  function press(key: number) {
    playKey(key);
    if (key === keyOf(drill.note)) setRightKey({ key });
    setDrill(pressKey(drill, key));
  }

  const { firstKey, lastKey } = CLEFS[drill.clef];

  return (
    <main className="card">
      <header>
        <div className="clefs" role="group" aria-label="Clef">
          {CLEF_OPTIONS.map(({ clef, label }) => (
            <button
              key={clef}
              type="button"
              aria-pressed={clef === drill.clef}
              onClick={() => setDrill(switchClef(drill, clef))}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="score">
          <span className="correct" aria-label={`${drill.correct} correct`}>
            ✓ {drill.correct}
          </span>
          <span className="strikes" aria-label={`${drill.strikes} strikes`}>
            ✗ {drill.strikes}
          </span>
        </p>
      </header>
      <Staff clef={drill.clef} note={drill.note} />
      <Keyboard
        firstKey={firstKey}
        lastKey={lastKey}
        wrongKeys={drill.wrongKeys}
        rightKey={rightKey?.key}
        onPress={press}
      />
      <footer>
        {soundFailed && <span role="status">Some piano sounds didn’t load. Reload to try again.</span>}
        <a href="./credits.txt">Piano sound by Alexander Holm (CC BY 3.0) · Credits</a>
      </footer>
    </main>
  );
}
