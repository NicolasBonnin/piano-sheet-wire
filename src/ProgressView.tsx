import { useMemo, useState } from 'react';
import { RULES, type Model } from './engine';
import { percent, seconds, whole } from './format';
import { LastSession } from './LastSession';
import { LineChart } from './LineChart';
import { staffPosition, type Accidental, type Clef } from './music';
import { displayName, type NoteNames } from './names';
import type { Answer } from './session';
import { notePool, type Settings } from './settings';
import { Ledgers, StaffFrame, WIDTH, yOf } from './Staff';
import { Stat } from './Stat';
import {
  STREAK_NOTES,
  dailyStats,
  mistakes,
  noteStats,
  streak,
  totalPoints,
  weakest,
  type MistakeKind,
  type NoteStats,
  type Status,
  type Trend,
} from './stats';

const STATUS: Record<Status, string> = {
  locked: 'Not started',
  learning: 'Learning',
  solid: 'Solid',
  mastered: 'Mastered',
};

const TREND: Record<Trend, string> = { up: '↑ Improving', down: '↓ Slipping', steady: '→ Steady' };

const MISTAKE: Record<MistakeKind, string> = {
  octave: 'Right note, wrong octave',
  accidental: 'Sharp or flat missed',
  step: 'One step off: a line for the space beside it',
  third: 'Two steps off: a line for the next line, or a space for the next space',
  other: 'Further off',
};

const dayName = (day: number) => new Date(day).toLocaleDateString('en', { month: 'short', day: 'numeric' });

export function ProgressView({ settings, log, model }: { settings: Settings; log: Answer[]; model: Model }) {
  const { clef, names } = settings;
  const pool = useMemo(() => notePool(settings, clef), [settings, clef]);
  const stats = useMemo(() => noteStats(model, clef, pool), [model, clef, pool]);
  const days = useMemo(() => dailyStats(log, clef, pool), [log, clef, pool]);
  const missed = useMemo(() => mistakes(log, clef), [log, clef]);
  const weak = weakest(stats);
  const started = stats.some((n) => n.status !== 'locked');
  const streakDays = streak(log, Date.now());
  const name = (note: string) => displayName(note, names);

  return (
    <div className="page progress">
      <dl className="stats">
        <Stat label="Points" value={whole(totalPoints(model, clef, pool))} detail={` of ${whole(pool.length * 100)}`} />
        <Stat
          label="Mastered"
          value={String(stats.filter((n) => n.status === 'mastered').length)}
          detail={` of ${pool.length}`}
        />
        <Stat label="Target time" value={seconds(model.targetMs[clef])} detail={` goal ${seconds(RULES.goalMs)}`} />
        <Stat label="Daily streak" value={streakDays === 1 ? '1 day' : `${streakDays} days`} />
      </dl>

      {log.length > 0 && <LastSession log={log} settings={settings} />}

      <Heatmap clef={clef} stats={stats} names={names} />

      {!started && <p className="hint">Nothing here yet. Play a session in this clef to fill it in.</p>}

      {weak.length > 0 && (
        <section>
          <h2>Weakest notes right now</h2>
          <ol className="chips">
            {weak.map((n) => (
              <li key={n.name}>
                <b>{name(n.name)}</b> {n.points} points
                {n.averageMs !== undefined && ` · ${seconds(n.averageMs)}`}
              </li>
            ))}
          </ol>
        </section>
      )}

      {missed.kinds.length > 0 && (
        <section>
          <h2>What goes wrong</h2>
          <ul className="mistakes">
            {missed.kinds.map(({ kind, count }) => (
              <li key={kind}>
                <b>{count}×</b> {MISTAKE[kind]}
              </li>
            ))}
          </ul>
          {missed.pairs.length > 0 && (
            <p>
              Most mixed up:{' '}
              {missed.pairs
                .map((p) => `${name(p.shown)} played as ${name(p.pressed)} (${p.count}×)`)
                .join(', ')}
            </p>
          )}
        </section>
      )}

      {started && (
        <section>
          <h2>Day by day</h2>
          {days.length > 1 ? (
            <div className="charts">
              <LineChart title="Points" days={days} valueOf={(d) => d.points} format={whole} />
              <LineChart
                title="Right on the first click"
                days={days}
                valueOf={(d) => d.firstTry}
                format={percent}
                max={1}
              />
              <LineChart title="Median time" days={days} valueOf={(d) => d.medianMs} format={seconds} />
            </div>
          ) : (
            <p className="hint">Charts appear after a second day of practice.</p>
          )}
          <p className="note">A day counts for your streak from {STREAK_NOTES} notes, in either clef.</p>
          <details>
            <summary>Daily numbers</summary>
            <div className="table">
              <table>
                <thead>
                  <tr>
                    <th>Day</th>
                    <th>Notes</th>
                    <th>Points</th>
                    <th>First click</th>
                    <th>Median time</th>
                  </tr>
                </thead>
                <tbody>
                  {days.toReversed().map((d) => (
                    <tr key={d.day}>
                      <th>{dayName(d.day)}</th>
                      <td>{d.notes}</td>
                      <td>{whole(d.points)}</td>
                      <td>{percent(d.firstTry)}</td>
                      <td>{seconds(d.medianMs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <details>
            <summary>Every note</summary>
            <div className="table">
              <table>
                <thead>
                  <tr>
                    <th>Note</th>
                    <th>Points</th>
                    <th>Status</th>
                    <th>First click</th>
                    <th>Average time</th>
                    <th>Trend</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.map((n) => (
                    <tr key={n.name}>
                      <th>{name(n.name)}</th>
                      <td>{n.points}</td>
                      <td>{STATUS[n.status]}</td>
                      <td>{percent(n.firstTry)}</td>
                      <td>{seconds(n.averageMs)}</td>
                      <td>{n.trend ? TREND[n.trend] : '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      )}
    </div>
  );
}

// One blue, light to dark, for 0–19, 20–39, … and 100 points.
const HEAT = ['#b6d5f8', '#84b9f3', '#519ced', '#257de0', '#1757ac', '#0e3d7e'];

const ROWS: { accidental: Accidental; label: string }[] = [
  { accidental: 0, label: 'Naturals' },
  { accidental: 1, label: 'Sharps' },
  { accidental: -1, label: 'Flats' },
];

function Heatmap({ clef, stats, names }: { clef: Clef; stats: NoteStats[]; names: NoteNames }) {
  const [selected, setSelected] = useState<string>();
  const shown = stats.find((n) => n.name === selected);

  return (
    <section>
      <h2>Strength of each note</h2>
      <div className="heatmap">
        {ROWS.map(({ accidental, label }) => {
          const notes = stats
            .filter((n) => n.note.accidental === accidental)
            .sort((a, b) => a.note.step - b.note.step);
          if (!notes.length) return null;
          const gap = (WIDTH - 44) / notes.length;
          return (
            <figure key={label}>
              <figcaption>{label}</figcaption>
              <StaffFrame clef={clef} label={label}>
                {notes.map((n, i) => {
                  const position = staffPosition(n.note, clef);
                  const x = 40 + gap * (i + 0.5);
                  return (
                    <g
                      key={n.name}
                      className={n.status === 'locked' ? 'heat locked' : 'heat'}
                      tabIndex={0}
                      role="img"
                      aria-label={describe(n, names)}
                      aria-current={n.name === selected || undefined}
                      onPointerEnter={() => setSelected(n.name)}
                      onPointerDown={() => setSelected(n.name)}
                      onFocus={() => setSelected(n.name)}
                    >
                      <rect x={x - gap / 2} y={0} width={gap} height={120} fill="transparent" />
                      <Ledgers position={position} x={x - 6.5} width={13} />
                      <ellipse cx={x} cy={yOf(position)} rx={4.6} ry={4} fill={HEAT[Math.floor(n.points / 20)]} />
                    </g>
                  );
                })}
              </StaffFrame>
            </figure>
          );
        })}
      </div>
      <p className="readout" aria-hidden="true">
        {shown ? describe(shown, names) : 'Point at a note to see its numbers.'}
      </p>
      <div className="legend">
        <span className="swatch locked" /> Not started
        <span className="scale">
          0
          {HEAT.map((color) => (
            <span key={color} className="swatch" style={{ background: color }} />
          ))}
          100 points: mastered
        </span>
      </div>
    </section>
  );
}

function describe(n: NoteStats, names: NoteNames): string {
  const parts = [displayName(n.name, names)];
  if (n.status === 'locked') return `${parts[0]} · not started`;
  parts.push(`${n.points} points`, STATUS[n.status].toLowerCase(), `${percent(n.firstTry)} on the first click`);
  if (n.averageMs !== undefined) parts.push(seconds(n.averageMs));
  if (n.trend) parts.push(TREND[n.trend]);
  return parts.join(' · ');
}
