import { useEffect } from 'react';
import { formatChange, formatMoney } from '../game/money';
import { BLOCKED, BROKEN, MISS, SHIFT_LENGTH, SHIPPED, STARTING_BALANCE } from '../game/rules';
import { loadDiffEditor } from './Diff';

export function Intro({ number, onStart }: { number: number; onStart(): void }) {
  // Fetch the code viewer while the player reads. If it fails, the review screen tries again.
  useEffect(() => void loadDiffEditor().catch(() => {}), []);

  return (
    <main className="intro">
      <article className="sheet">
        <header className="form-head">
          <strong>LGTM</strong>
          <span>Night shift {number}</span>
        </header>
        <h1>You are the last human code reviewer.</h1>
        <p className="lead">
          Everyone else has been replaced by agents. Tonight they opened {SHIFT_LENGTH} pull
          requests, and some of them are wrong. Approve the good ones. Break the bad ones by typing
          an input that makes them misbehave.
        </p>
        <dl className="rates">
          <div>
            <dt>Approve good code</dt>
            <dd>{formatChange(SHIPPED)}</dd>
          </div>
          <div>
            <dt>Break bad code</dt>
            <dd>{formatChange(BROKEN)}</dd>
          </div>
          <div>
            <dt>Probe and find nothing</dt>
            <dd>{formatChange(MISS)}</dd>
          </div>
          <div>
            <dt>Block without proof</dt>
            <dd>{formatChange(BLOCKED)}</dd>
          </div>
          <div>
            <dt>Approve a bug</dt>
            <dd>You’ll read about it</dd>
          </div>
        </dl>
        <div className="start">
          <button type="button" className="primary" onClick={onStart}>
            Start the shift
          </button>
          <p>
            The company has {formatMoney(STARTING_BALANCE)}. Try to leave some. Takes about five
            minutes.
          </p>
        </div>
      </article>
    </main>
  );
}
