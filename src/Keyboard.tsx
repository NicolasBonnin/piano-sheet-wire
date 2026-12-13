import { useState, type PointerEvent } from 'react';
import { isBlackKey, keyName } from './music';
import { displayName, type NoteNames } from './names';

const WHITE_WIDTH = 45;
const WHITE_HEIGHT = 206;
const BLACK_WIDTH = 30;
const BLACK_HEIGHT = 124;
const MIDDLE_C = 60;

// Black keys aren't centred on the gap between white keys on a real piano.
const BLACK_OFFSET: Record<number, number> = { 1: -3, 3: 4, 6: -4, 8: 0, 10: 4 };

interface Props {
  firstKey: number;
  lastKey: number;
  names: NoteNames;
  /** Off when the keys stand for every octave. */
  showOctaves: boolean;
  wrongKeys: number[];
  /** The key just answered correctly, while it's lit. */
  rightKey: number | undefined;
  onPress: (key: number) => void;
}

export function Keyboard({ firstKey, lastKey, names, showOctaves, wrongKeys, rightKey, onPress }: Props) {
  // The key under a held click or finger. It only counts once released, so you
  // can slide to another key, or off the piano to cancel.
  const [heldKey, setHeldKey] = useState<number>();
  const release = () => setHeldKey(undefined);

  const white: { key: number; x: number }[] = [];
  const black: { key: number; x: number }[] = [];
  for (let key = firstKey; key <= lastKey; key++) {
    const nextWhiteX = white.length * WHITE_WIDTH;
    if (isBlackKey(key)) {
      black.push({ key, x: nextWhiteX - BLACK_WIDTH / 2 + BLACK_OFFSET[key % 12]! });
    } else {
      white.push({ key, x: nextWhiteX });
    }
  }

  const label = (key: number) => (showOctaves ? keyName(key) : keyName(key).slice(0, -1));

  // Red wins: the key may already be a wrong answer to the next note.
  const mark = (key: number) =>
    wrongKeys.includes(key) ? ' wrong' : key === rightKey ? ' right' : '';

  const keyProps = (key: number, color: 'white' | 'black') => ({
    className: `key ${color}${mark(key)}${key === heldKey ? ' held' : ''}`,
    role: 'button',
    'aria-label': displayName(label(key), names),
    onPointerDown: (event: PointerEvent) => {
      if (event.button !== 0) return;
      // Touches stay tied to the first key unless released from it.
      const target = event.target as Element;
      if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId);
      setHeldKey(key);
    },
    onPointerEnter: () => {
      if (heldKey !== undefined) setHeldKey(key);
    },
    onPointerUp: () => {
      if (heldKey !== undefined) onPress(key);
    },
  });

  return (
    <svg
      className={showOctaves ? 'keyboard' : 'keyboard one-octave'}
      viewBox={`-1 -1 ${white.length * WHITE_WIDTH + 2} ${WHITE_HEIGHT + 2}`}
      role="group"
      aria-label="Piano"
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
    >
      <defs>
        <linearGradient id="white-key" x2="0" y2="1">
          <stop offset="0" stopColor="#f0f0f0" />
          <stop offset="0.6" stopColor="#fff" />
        </linearGradient>
        <linearGradient id="black-key" x2="0" y2="1">
          <stop offset="0" stopColor="#3a3c3c" />
          <stop offset="1" stopColor="#4d4d52" />
        </linearGradient>
      </defs>
      {white.map(({ key, x }) => (
        <g key={key} {...keyProps(key, 'white')}>
          <path
            className="body"
            d={`M${x} 0h${WHITE_WIDTH}v${WHITE_HEIGHT - 7}q0 7 -7 7h${14 - WHITE_WIDTH}q-7 0 -7 -7z`}
          />
          {key % 12 === 0 && (
            <text x={x + WHITE_WIDTH / 2} y={WHITE_HEIGHT - 13}>
              {label(key)}
            </text>
          )}
          {showOctaves && key === MIDDLE_C && <circle cx={x + WHITE_WIDTH / 2} cy={WHITE_HEIGHT - 6} r={1.8} />}
        </g>
      ))}
      {black.map(({ key, x }) => (
        <g key={key} {...keyProps(key, 'black')}>
          <path
            className="body"
            d={`M${x} 0h${BLACK_WIDTH}v${BLACK_HEIGHT - 6}q0 6 -6 6h${12 - BLACK_WIDTH}q-6 0 -6 -6z`}
          />
          <path className="top" d={`M${x + 4} 0h${BLACK_WIDTH - 8}v95q0 10 -11 10q-11 0 -11 -10z`} />
        </g>
      ))}
    </svg>
  );
}
