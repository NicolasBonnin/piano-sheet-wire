import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Answer } from './session';

interface Schema extends DBSchema {
  answers: { key: number; value: Answer };
}

let database: Promise<IDBPDatabase<Schema>> | undefined;

const open = () =>
  (database ??= openDB<Schema>('piano-sheet-wire', 1, {
    upgrade(db) {
      db.createObjectStore('answers', { autoIncrement: true });
    },
  }));

export async function saveAnswer(answer: Answer): Promise<void> {
  await (await open()).add('answers', answer);
}

/** Every saved answer, oldest first. */
export async function loadAnswers(): Promise<Answer[]> {
  return (await open()).getAll('answers');
}

/** Erases every answer, and with them all progress. */
export async function clearAnswers(): Promise<void> {
  await (await open()).clear('answers');
}
