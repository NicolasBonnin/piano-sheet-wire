import { useMemo } from 'react';
import { percent, seconds, whole } from './format';
import { displayName } from './names';
import { summarize, type Answer } from './session';
import type { Settings } from './settings';
import { Stat } from './Stat';
import { sessionGains } from './stats';

interface Props {
  /** Every saved answer, or undefined while it loads. */
  log: Answer[] | undefined;
  settings: Settings;
  title: string;
  canStart: boolean;
  onStart: () => void;
}

export function SessionPanel({ log, settings, title, canStart, onStart }: Props) {
  return (
    <section className="panel">
      {log?.length ? (
        <LastSession title={title} log={log} settings={settings} />
      ) : (
        log && (
          <p className="hint">
            {settings.newNotes === 'gradual'
              ? 'You start with a few notes. More join in as you get them right.'
              : 'Find each note on the piano.'}
          </p>
        )
      )}
      {!canStart && <p className="hint">This range has too few notes. Widen it in Settings.</p>}
      <button type="button" className="start" disabled={!log || !canStart} onClick={onStart}>
        Start
      </button>
    </section>
  );
}

function LastSession({ title, log, settings }: { title: string; log: Answer[]; settings: Settings }) {
  const id = log.at(-1)!.sessionId;
  const answers = log.filter((a) => a.sessionId === id);
  const summary = summarize(answers);
  const gains = useMemo(() => sessionGains(log, settings), [log, settings]);
  const bothClefs = new Set(answers.map((a) => a.clef)).size > 1;
  const list = (notes: string[]) => notes.map((n) => displayName(n, settings.names)).join(', ');
  const sign = gains.points > 0 ? '+' : gains.points < 0 ? '−' : '';

  return (
    <>
      <h1>{title}</h1>
      <dl className="stats">
        <Stat label="Points" value={sign + whole(Math.abs(gains.points))} />
        <Stat label="Correct" value={String(summary.correct)} />
        <Stat label="Strikes" value={String(summary.strikes)} />
        <Stat label="Accuracy" value={percent(summary.accuracy)} />
        <Stat label="Average" value={seconds(summary.averageMs)} />
        <Stat label="Median" value={seconds(summary.medianMs)} />
      </dl>
      {(gains.met.length > 0 || gains.mastered.length > 0) && (
        <div className="gains">
          {gains.mastered.length > 0 && (
            <p>
              <b>Mastered</b> {list(gains.mastered)}
            </p>
          )}
          {gains.met.length > 0 && (
            <p>
              <b>New notes</b> {list(gains.met)}
            </p>
          )}
        </div>
      )}
      {summary.slowest.length > 0 && (
        <div>
          <h2>Slowest notes</h2>
          <ol className="chips">
            {summary.slowest.map(({ clef, note, averageMs }) => (
              <li key={clef + note}>
                <b>{displayName(note, settings.names)}</b>
                {bothClefs && ` ${clef}`} {seconds(averageMs)}
              </li>
            ))}
          </ol>
        </div>
      )}
    </>
  );
}
