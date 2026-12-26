import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { createJudge } from '../engine/client';
import { compare, type Comparison } from '../game/comparison';
import { formatChange } from '../game/money';
import { BLOCKED, BROKEN, MAX_MISSES, MISS, SHIPPED } from '../game/rules';
import type { Action } from '../game/shift';
import type { Puzzle } from '../puzzles/types';
import { ComparisonTable } from './ComparisonTable';

const judge = createJudge();

type Probe =
  | { status: 'idle' | 'running' | 'failed' }
  | { status: 'invalid'; reason: string }
  | { status: 'missed'; comparison: Comparison };

interface Props {
  puzzle: Puzzle;
  misses: number;
  dispatch: Dispatch<Action>;
}

export function DecisionSlip({ puzzle, misses, dispatch }: Props) {
  const [input, setInput] = useState(puzzle.exampleInput);
  const [probe, setProbe] = useState<Probe>({ status: 'idle' });
  const decision = useRef<HTMLHeadingElement>(null);
  const running = probe.status === 'running';
  const left = MAX_MISSES - misses;

  // The probe form is gone after the last miss, and focus would go with it.
  useEffect(() => {
    if (left === 0) decision.current?.focus();
  }, [left]);

  const runProbe = async (event: FormEvent) => {
    event.preventDefault();
    if (running) return;
    setProbe({ status: 'running' });
    try {
      const { fn, after, reference, accepts, id: puzzleId } = puzzle;
      const result = await judge.judge({ fn, after, reference, accepts, input });
      if (result.kind === 'invalid') {
        setProbe({ status: 'invalid', reason: result.reason });
      } else if (result.kind === 'same') {
        setProbe({ status: 'missed', comparison: compare(result) });
        dispatch({ type: 'miss', puzzleId });
      } else {
        dispatch({ type: 'break', puzzleId, proof: compare(result) });
      }
    } catch {
      // A worker that failed to load keeps failing, so the next probe gets a new one.
      judge.dispose();
      setProbe({ status: 'failed' });
    }
  };

  const submitOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };

  const decide = (type: 'approve' | 'block') => () => {
    if (!running) dispatch({ type });
  };

  return (
    <section className="sheet slip" aria-label="Your review">
      {left > 0 && (
        <form onSubmit={runProbe}>
          <h2>Try to break it</h2>
          <label htmlFor="probe">
            Input for <code>{puzzle.params.map(({ name }) => name).join(', ')}</code>
          </label>
          <textarea
            id="probe"
            rows={2}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={submitOnEnter}
            aria-describedby="probe-cost"
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
          <button type="submit" className="primary" aria-disabled={running}>
            {running ? 'Running…' : 'Run probe'}
          </button>
          <p id="probe-cost">
            Finds a bug: <b>{formatChange(BROKEN)}</b>. Finds nothing: <b>{formatChange(MISS)}</b>.
            Invalid input is free. <b>{left === 1 ? '1 miss' : `${left} misses`} left.</b>
          </p>
        </form>
      )}
      <div role="status" className="probe-result">
        <ProbeReport probe={probe} />
      </div>
      <h2 ref={decision} tabIndex={-1}>
        {left > 0 ? 'Or decide now' : 'No probes left. Decide.'}
      </h2>
      <div className="decision">
        <button
          type="button"
          onClick={decide('approve')}
          aria-disabled={running}
          aria-describedby="approve-cost"
        >
          Approve
        </button>
        <p id="approve-cost">
          Clean: <b>{formatChange(SHIPPED)}</b>. Buggy: the company pays for the incident.
        </p>
        <button
          type="button"
          onClick={decide('block')}
          aria-disabled={running}
          aria-describedby="block-cost"
        >
          Block without proof
        </button>
        <p id="block-cost">
          <b>{formatChange(BLOCKED)}</b> either way. The agent will appeal.
        </p>
      </div>
    </section>
  );
}

function ProbeReport({ probe }: { probe: Probe }) {
  switch (probe.status) {
    case 'idle':
      return null;
    case 'running':
      return <p>Running both versions in the sandbox…</p>;
    case 'invalid':
      return (
        <p>
          <b>Invalid input, no charge.</b> {probe.reason}
        </p>
      );
    case 'failed':
      return (
        <p>
          <b>The sandbox broke, not the code.</b> No charge. Run the probe again.
        </p>
      );
    case 'missed':
      return (
        <>
          <p>
            <b>No bug found, {formatChange(MISS)}.</b> The code did what the spec says.
          </p>
          <ComparisonTable comparison={probe.comparison} />
        </>
      );
  }
}
