import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { createJudge } from '../engine/client';
import { compare, type Comparison } from '../game/comparison';
import { formatChange } from '../game/money';
import { BLOCKED, BROKEN, MAX_MISSES, MISS, SHIPPED } from '../game/rules';
import type { Action } from '../game/shift';
import type { Puzzle } from '../puzzles/types';
import { ComparisonTable } from './ComparisonTable';
import { useSettled } from './useSettled';

const judge = createJudge();

type Probe =
  | { status: 'idle' | 'running' | 'failed' }
  | { status: 'invalid'; reason: string }
  | { status: 'example' | 'tried' | 'missed'; comparison: Comparison };

interface Props {
  puzzle: Puzzle;
  /** Inputs that already found nothing. */
  tried: readonly string[];
  dispatch: Dispatch<Action>;
}

export function DecisionSlip({ puzzle, tried, dispatch }: Props) {
  const [input, setInput] = useState(puzzle.exampleInput);
  const [probe, setProbe] = useState<Probe>({ status: 'idle' });
  const decision = useRef<HTMLHeadingElement>(null);
  const running = probe.status === 'running';
  const left = MAX_MISSES - tried.length;
  // A miss moves the buttons, so a second click could land on another one.
  const { settled, counts } = useSettled(left);
  const locked = !settled || running;

  // The probe form is gone after the last miss, and focus would go with it.
  useEffect(() => {
    if (left === 0) decision.current?.focus();
  }, [left]);

  const runProbe = async (event: FormEvent) => {
    event.preventDefault();
    if (locked) return;
    setProbe({ status: 'running' });
    try {
      const { fn, after, reference, accepts, id: puzzleId } = puzzle;
      const code = { fn, after, reference, accepts };
      const result = await judge.judge({ ...code, input });
      if (result.kind === 'invalid') {
        setProbe({ status: 'invalid', reason: result.reason });
      } else if (result.kind === 'same') {
        // The judge rewrites input in one canonical form, so reformatting does not hide a repeat.
        const example = await judge.judge({ ...code, input: puzzle.exampleInput });
        const comparison = compare(result);
        if (example.kind === 'same' && example.input === result.input) {
          setProbe({ status: 'example', comparison });
        } else if (tried.includes(comparison.input)) {
          setProbe({ status: 'tried', comparison });
        } else {
          setProbe({ status: 'missed', comparison });
          dispatch({ type: 'miss', puzzleId, input: comparison.input });
        }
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
    if (!event.repeat) event.currentTarget.form?.requestSubmit();
  };

  const decide = (type: 'approve' | 'block') => (event: MouseEvent) => {
    if (!running && counts(event.nativeEvent)) dispatch({ type, puzzleId: puzzle.id });
  };

  return (
    <section className={running ? 'sheet slip running' : 'sheet slip'} aria-label="Your review">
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
          <button type="submit" className="primary" aria-disabled={locked}>
            {running ? 'Running…' : 'Run probe'}
          </button>
          <p id="probe-cost">
            Finds a bug: <b>{formatChange(BROKEN)}</b>. Finds nothing: <b>{formatChange(MISS)}</b>.
            The example and invalid input are free.{' '}
            <b>{left === 1 ? '1 miss' : `${left} misses`} left.</b>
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
          aria-disabled={locked}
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
          aria-disabled={locked}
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
    case 'example':
      return (
        <>
          <p>
            <b>That is the example, no charge.</b> It shows how a probe works, and it never finds a
            bug. Now try one of your own.
          </p>
          <ComparisonTable comparison={probe.comparison} />
        </>
      );
    case 'tried':
      return (
        <>
          <p>
            <b>Already tried, no charge.</b> The answer has not changed.
          </p>
          <ComparisonTable comparison={probe.comparison} />
        </>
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
