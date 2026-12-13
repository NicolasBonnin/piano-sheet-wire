import { useEffect, useMemo, useRef, useState } from 'react';
import { clearAnswers, loadAnswers, saveAnswer } from './answerLog';
import { visibleNow } from './clock';
import { replay } from './engine';
import { changeClef, nextNote, pressKey, startPractice, type Practice } from './practice';
import type { Answer } from './session';
import { notePool, type Settings } from './settings';

/** How long the sound gets before the next note, when asked to wait for it. */
const AFTER_SOUND_MS = 1000;

/**
 * Runs sessions: keeps the clock, saves answers and shows the next note.
 * While `playing`, there's always a note waiting.
 */
export function usePractice(settings: Settings, playing: boolean) {
  /** Every answer from finished sessions. Undefined until it's loaded. */
  const [log, setLog] = useState<Answer[]>();
  /** The session in progress, or ready to start. */
  const [practice, setPractice] = useState<Practice>();
  const [saveFailed, setSaveFailed] = useState(false);
  const noteShownAt = useRef(0);

  useEffect(() => {
    loadAnswers()
      .then(setLog)
      .catch((error: unknown) => {
        console.error('Could not load the saved answers', error);
        setLog([]);
      });
  }, []);

  const model = useMemo(() => replay(log ?? []), [log]);
  const canPlay = notePool(settings, settings.clef).length > 1;

  function show(next: Practice) {
    setPractice(next);
    noteShownAt.current = visibleNow();
  }

  useEffect(() => {
    if (!playing || !log || practice || !canPlay) return;
    setPractice(startPractice(settings, model, Date.now()));
  }, [playing, log, practice, canPlay, settings, model]);

  function end() {
    if (practice?.answers.length) setLog([...(log ?? []), ...practice.answers]);
    setPractice(undefined);
  }

  async function reset() {
    await clearAnswers();
    setLog([]);
  }

  function press(key: number) {
    if (!practice || practice.solved) return;
    const elapsedMs = Math.round(visibleNow() - noteShownAt.current);
    const next = pressKey(practice, key, elapsedMs, Date.now());
    saveAnswer(next.answers.at(-1)!).catch((error: unknown) => {
      console.error('Could not save the answer', error);
      setSaveFailed(true);
    });
    if (next.solved && settings.next === 'immediate') show(nextNote(next, Date.now()));
    else setPractice(next);
  }

  function switchClef() {
    const clef = settings.clef;
    if (!practice || practice.settings.clef === clef) return;
    if (canPlay) show(changeClef(practice, clef, Date.now()));
    else end();
  }
  useEffect(switchClef, [settings.clef]);

  useEffect(() => {
    if (!practice?.solved) return;
    const timer = setTimeout(() => show(nextNote(practice, Date.now())), AFTER_SOUND_MS);
    return () => clearTimeout(timer);
  }, [practice]);

  return { log, model, practice, canPlay, saveFailed, end, press, reset };
}
