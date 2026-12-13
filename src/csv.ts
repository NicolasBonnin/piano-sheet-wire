import type { Answer } from './session';

const COLUMNS = ['time', 'session', 'clef', 'noteShown', 'keyPressed', 'correct', 'responseMs', 'paused'];

/** Local time, in a form spreadsheets read as a date. */
const dateTime = (ms: number) => new Date(ms).toLocaleString('sv');

/** One row per answer. `paused` marks each note that went past the time limit, once. */
export function toCsv(answers: Answer[]): string {
  // Answers are timed from a session's first right one on, so after that no time means a pause.
  const timed = new Set<number>();
  const rows = answers.map((a, i) => {
    const last = answers[i - 1];
    const alreadyMarked =
      last &&
      !last.correct &&
      last.responseMs === undefined &&
      last.sessionId === a.sessionId &&
      last.clef === a.clef &&
      last.noteShown === a.noteShown;
    const paused = a.responseMs === undefined && timed.has(a.sessionId) && !alreadyMarked;
    if (a.correct) timed.add(a.sessionId);
    return [
      dateTime(a.timestamp),
      dateTime(a.sessionId),
      a.clef,
      a.noteShown,
      a.keyPressed,
      a.correct,
      a.responseMs ?? '',
      paused,
    ];
  });
  return [COLUMNS, ...rows].map((row) => row.join(',')).join('\r\n');
}

/** Saves the answers as a CSV file named after today. */
export function downloadCsv(answers: Answer[]): void {
  const url = URL.createObjectURL(new Blob([toCsv(answers)], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `piano-answers-${dateTime(Date.now()).slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
