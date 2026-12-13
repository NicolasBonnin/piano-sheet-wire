/** How notes are named on screen. The answer log always uses letters. */
export type NoteNames = 'solfege' | 'letters';

const SOLFEGE: Record<string, string> = {
  C: 'Do',
  D: 'Re',
  E: 'Mi',
  F: 'Fa',
  G: 'Sol',
  A: 'La',
  B: 'Si',
};

/** Turns a logged name such as Fb5 into Fa♭5 or F♭5. */
export function displayName(name: string, names: NoteNames): string {
  const letter = name[0]!;
  const rest = name.slice(1).replace('#', '♯').replace('b', '♭');
  return (names === 'solfege' ? SOLFEGE[letter]! : letter) + rest;
}
