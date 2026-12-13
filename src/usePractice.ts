import { useEffect, useMemo, useRef, useState } from 'react';
import { loadAnswers, saveAnswer } from './answerLog';
import { visibleNow } from './clock';
import { replay } from './engine';
import { changeClef, nextNote, pressKey, startPractice, type Practice } from './practice';
import type { Answer } from './session';
import type { Settings } from './settings';

/** A session ends by itself after this long without an answer. */
const IDLE_MS = 2 * 60 * 1000;
/** How long the sound gets before the next note, when asked to wait for it. */
const AFTER_SOUND_MS = 1000;

/** Runs sessions: keeps the clock, saves answers and shows the next note. */
export function usePractice(settings: Settings) {
  /** Every answer from finished sessions. Undefined until it's loaded. */
  const [log, setLog] = useState<Answer[]>();
  /** The session in progress, if any. */
  const [practice, setPractice] = useState<Practice>();
  const [endedIdle, setEndedIdle] = useState<boolean>();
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

  function show(next: Practice) {
    setPractice(next);
    noteShownAt.current = visibleNow();
  }

  function start() {
    show(startPractice(settings, model, Date.now()));
  }

  function end(idle = false) {
    if (practice?.answers.length) {
      setLog([...(log ?? []), ...practice.answers]);
      setEndedIdle(idle);
    }
    setPractice(undefined);
  }

  function press(key: number) {
    if (!practice || practice.solved) return;
    const responseMs = Math.round(visibleNow() - noteShownAt.current);
    const next = pressKey(practice, key, responseMs, Date.now());
    saveAnswer(next.answers.at(-1)!).catch((error: unknown) => {
      console.error('Could not save the answer', error);
      setSaveFailed(true);
    });
    if (next.solved && settings.next === 'immediate') show(nextNote(next, Date.now()));
    else setPractice(next);
  }

  function switchClef() {
    const clef = settings.clef;
    if (practice && practice.settings.clef !== clef) show(changeClef(practice, clef, Date.now()));
  }
  useEffect(switchClef, [settings.clef]);

  useEffect(() => {
    if (!practice?.solved) return;
    const timer = setTimeout(() => show(nextNote(practice, Date.now())), AFTER_SOUND_MS);
    return () => clearTimeout(timer);
  }, [practice]);

  // Every answer and every new note restarts this timer.
  useEffect(() => {
    if (!practice) return;
    const timer = setTimeout(() => end(true), IDLE_MS);
    return () => clearTimeout(timer);
  }, [practice]);

  return { log, model, practice, endedIdle, saveFailed, start, end, press };
}
