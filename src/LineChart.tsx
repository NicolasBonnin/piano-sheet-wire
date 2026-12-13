import { useState, type PointerEvent } from 'react';
import type { DayStats } from './stats';

const WIDTH = 300;
const HEIGHT = 132;
const TOP = 20;
const BOTTOM = 112;
const LEFT = 6;
const RIGHT = 294;

interface Props {
  title: string;
  days: DayStats[];
  valueOf: (day: DayStats) => number | undefined;
  format: (value: number) => string;
  /** Top of the scale. By default, the highest value. */
  max?: number;
}

const dayName = (day: number) => new Date(day).toLocaleDateString('en', { month: 'short', day: 'numeric' });

/** One measure over the days practised. Shows the latest value, or the one pointed at. */
export function LineChart({ title, days, valueOf, format, max }: Props) {
  const [pointed, setPointed] = useState<number>();
  const points = days.flatMap((d) => {
    const value = valueOf(d);
    return value === undefined ? [] : [{ day: d.day, value }];
  });
  if (!points.length) return null;

  const first = points[0]!.day;
  const span = points.at(-1)!.day - first || 1;
  const top = max ?? (Math.max(...points.map((p) => p.value)) || 1);
  const x = (day: number) => LEFT + ((day - first) / span) * (RIGHT - LEFT);
  const y = (value: number) => BOTTOM - (value / top) * (BOTTOM - TOP);
  const current = points.find((p) => p.day === pointed) ?? points.at(-1)!;

  function point(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * WIDTH;
    const distance = (day: number) => Math.abs(x(day) - at);
    setPointed(points.reduce((a, b) => (distance(b.day) < distance(a.day) ? b : a)).day);
  }

  return (
    <figure className="chart">
      <figcaption>
        {title}
        <b>{format(current.value)}</b>
        <small>{dayName(current.day)}</small>
      </figcaption>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`${title}, from ${format(points[0]!.value)} to ${format(points.at(-1)!.value)}`}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={() => setPointed(undefined)}
      >
        <line className="grid" x1={0} x2={WIDTH} y1={TOP} y2={TOP} />
        <line className="axis" x1={0} x2={WIDTH} y1={BOTTOM} y2={BOTTOM} />
        {pointed !== undefined && (
          <line className="axis" x1={x(current.day)} x2={x(current.day)} y1={TOP} y2={BOTTOM} />
        )}
        <polyline points={points.map((p) => `${x(p.day)},${y(p.value)}`).join(' ')} />
        <circle cx={x(current.day)} cy={y(current.value)} r={4.5} />
        <text x={0} y={TOP - 5}>
          {format(top)}
        </text>
        <text x={0} y={HEIGHT - 6}>
          {dayName(first)}
        </text>
        <text x={WIDTH} y={HEIGHT - 6} textAnchor="end">
          {dayName(points.at(-1)!.day)}
        </text>
      </svg>
    </figure>
  );
}
