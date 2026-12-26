import {
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { createJudge } from '../../engine/client';
import { formatChange, formatMoney } from '../../game/money';
import { BLOCKED, MAX_MISSES, MISS, SHIPPED } from '../../game/rules';
import type { Action } from '../../game/shift';
import type { Puzzle } from '../../puzzles/types';
import { useSettled } from '../useSettled';
import { exampleOf, examine, recall, type Finding } from './examine';
import { usePictures } from './pictures';
import { isStill, smoothly } from './smoothly';
import { reduceBench, startOf } from './state';
import { useDock } from './useDock';
import { useWholePress } from './useWholePress';
import { didOf, noteOf, spokenOf, triesLeft } from './words';

const judge = createJudge();

/** What just happened, for the sound. No cue comes before the screen shows the same. */
export type Cue = 'press' | 'print' | 'match' | 'split' | 'stamp';

/** What the bench asks of the page around it. */
export interface Desk {
  /** Saves a decision or a miss at once. The page goes on showing what it was until `reveal`. */
  commit(action: Action): void;
  reveal(): void;
  /** Both versions start to run. It says nothing about the result. */
  onProbe(): void;
  /** The stamp lands on the request. */
  onStamp(): void;
  onCue?: ((cue: Cue) => void) | undefined;
}

interface Props {
  puzzle: Puzzle;
  /** Inputs that already found nothing. */
  tried: readonly string[];
  desk: Desk;
}

/** From the press on Approve to the result. The same for good and bad code. */
const STAMP_MS = 520;
/** The parted lanes stay for a moment, because the slip with the result does not show them yet. */
const PARTED_MS = 300;
const SLOW_MS = 200;

export function Bench({ puzzle, tried, desk }: Props) {
  const [state, send] = useReducer(reduceBench, puzzle.exampleInput, startOf);
  const { input, phase, finding, known } = state;
  const [pictures, dropPictures] = usePictures();
  const [isSlow, setSlow] = useState(false);
  const bench = useRef<HTMLElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const decision = useRef<HTMLHeadingElement>(null);
  const isTyping = useDock(bench);
  const isWholePress = useWholePress();

  const left = MAX_MISSES - tried.length;
  // A miss moves the buttons, so a second click could land on another one.
  const isLocked = !useSettled(left) || phase !== 'ready';
  const names = puzzle.params.map(({ name }) => name);

  const latest = useRef({ tried, isHere: false });
  useLayoutEffect(() => {
    latest.current = { tried, isHere: true };
    return () => {
      latest.current.isHere = false;
    };
  });

  useEffect(() => {
    exampleOf(judge, puzzle).catch(() => {});
  }, [puzzle]);

  // The field is gone after the last miss, and the focus would go with it.
  useEffect(() => {
    if (left === 0) decision.current?.focus({ preventScroll: true });
  }, [left]);

  useLayoutEffect(() => {
    const area = field.current;
    if (!area) return;
    area.style.height = 'auto';
    area.style.height = `${area.scrollHeight + 2}px`;
  }, [input]);

  useEffect(() => {
    if (phase !== 'running') return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [phase]);

  // After a reload the shift knows which inputs missed, but not what they returned.
  useEffect(() => {
    for (const key of tried) {
      if (Object.hasOwn(known, key)) continue;
      recall(judge, puzzle, key).then(
        (result) => result && send({ type: 'recall', key, result }),
        () => {},
      );
    }
    // A miss of this visit is known before it is in the list.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [tried.length]);

  const run = async (event: FormEvent) => {
    event.preventDefault();
    if (isLocked) return;
    send({ type: 'run' });
    desk.onProbe();
    desk.onCue?.('press');
    let found: Finding | { kind: 'failed' };
    try {
      found = await examine(judge, puzzle, input, () => latest.current.tried);
    } catch {
      // A worker that failed to load keeps failing, so the next run gets a new one.
      judge.dispose();
      found = { kind: 'failed' };
    }
    // Another tab has decided this request in the meantime.
    if (!latest.current.isHere) return;
    // Saved now, so that a reload during the print neither loses nor repeats it.
    if (found.kind === 'missed')
      desk.commit({ type: 'miss', puzzleId: puzzle.id, input: found.comparison.input });
    if (found.kind === 'broken')
      desk.commit({ type: 'break', puzzleId: puzzle.id, proof: found.comparison });
    send({ type: 'found', finding: found });
  };

  const onShown = () => {
    if (phase !== 'printing') return;
    send({ type: 'shown' });
    if (finding?.kind === 'broken') {
      setTimeout(() => smoothly(desk.reveal), pictures ? PARTED_MS : 0);
      return;
    }
    desk.reveal();
    desk.onCue?.('match');
  };

  // Without the lanes the result shows as text, at once.
  useLayoutEffect(() => {
    if (phase === 'printing' && !pictures) onShown();
  });

  const decide = (type: 'approve' | 'block') => () => {
    if (isLocked || !isWholePress()) return;
    send({ type: 'decide' });
    desk.commit({ type, puzzleId: puzzle.id });
    if (type === 'block' || isStill()) return smoothly(desk.reveal);
    desk.onStamp();
    desk.onCue?.('stamp');
    setTimeout(() => smoothly(desk.reveal), STAMP_MS);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const isField = event.target === field.current;
    if (event.key !== 'Enter' || (isField && (event.shiftKey || event.nativeEvent.isComposing)))
      return;
    // A held Enter would press the button again with every repeat.
    if (isField || event.repeat) event.preventDefault();
    if (isField && !event.repeat) field.current!.form!.requestSubmit();
  };

  const edit = (text: string) => send({ type: 'edit', input: text });
  const isPrinting = phase === 'printing';
  const result = finding && 'result' in finding ? finding.result : null;
  const note = finding && !isPrinting ? noteOf(finding) : null;
  const did = note && result?.kind === 'same' ? didOf(result.expected) : null;
  const changed = did && finding && 'comparison' in finding && finding.comparison.mutation;
  const drawing = pictures?.drawingOf(puzzle.id);
  const classes = [
    'bench',
    result && 'ran',
    left === 0 && 'spent',
    isTyping && 'typing',
    pictures === null && 'plain',
    phase === 'running' && 'running',
  ];

  return (
    <section
      className={classes.filter(Boolean).join(' ')}
      ref={bench}
      aria-label="Test bench"
      onKeyDown={onKeyDown}
    >
      {left > 0 && (
        <form onSubmit={run}>
          <div className="ask">
            <h2>
              <label htmlFor="probe">Try to break it</label>
            </h2>
            <p id="types">{puzzle.params.map(({ name, type }) => `${name}: ${type}`).join(', ')}</p>
          </div>
          <div className="typed">
            <div className="call">
              <span>{puzzle.fn}(</span>
              <textarea
                id="probe"
                ref={field}
                rows={1}
                value={input}
                onChange={(event) => edit(event.target.value)}
                aria-describedby="types cost"
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                enterKeyHint="go"
                spellCheck={false}
              />
              <span>)</span>
            </div>
            <div className="drawn-input">
              {pictures && (
                <pictures.Shield onBreak={dropPictures}>
                  <pictures.InputDrawing input={input} names={names} drawing={drawing} />
                </pictures.Shield>
              )}
            </div>
          </div>
          <button
            type="submit"
            className="run"
            aria-label="Run"
            aria-describedby="cost"
            aria-disabled={isLocked}
          >
            Run
            <small id="cost">
              <span className="wide">A miss costs {formatMoney(-MISS)}. </span>
              <span className="narrow">Miss {formatChange(MISS)} </span>
              {triesLeft(left)}
            </small>
          </button>
        </form>
      )}
      {(left > 0 || result) && (
        <div className="copies">
          {pictures && (
            <pictures.Shield onBreak={dropPictures}>
              <pictures.Lanes
                result={result}
                drawing={drawing}
                play={isPrinting}
                skipIn={bench}
                onPrint={() => desk.onCue?.('print')}
                onSplit={() => desk.onCue?.('split')}
                onEnd={onShown}
              />
            </pictures.Shield>
          )}
        </div>
      )}
      <div className="note">
        {isSlow && <p>Running both versions…</p>}
        {note && (
          <p>
            <b>{note[0]}</b> {note[1]}
          </p>
        )}
        {did && (
          <p className="full">
            Both versions {did[0]} <code>{did[1]}</code>
            {changed && (
              <>
                {' '}
                and left the input as <code>{changed.expected}</code>
              </>
            )}
          </p>
        )}
      </div>
      {tried.length > 0 && (
        <ul className="clues" aria-label="Your clues">
          {tried.toReversed().map((key) => {
            const clue = Object.hasOwn(known, key) ? known[key] : undefined;
            const pick = () => {
              if (isLocked || left === 0) return;
              edit(clue?.input ?? key);
              field.current?.focus();
            };
            return (
              <li key={key}>
                <button
                  type="button"
                  title={left > 0 ? 'Edit this input again' : undefined}
                  aria-disabled={isLocked || left === 0}
                  onClick={pick}
                >
                  <span>{key}</span> {clue && <span>both {didOf(clue.expected).join(' ')}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="decide">
        <h2 ref={decision} tabIndex={-1}>
          {left > 0 ? 'Or decide now' : 'No tries left. Approve it or block it.'}
        </h2>
        <button
          type="button"
          className="approve"
          onClick={decide('approve')}
          aria-label="Approve"
          aria-describedby="approve-pays"
          aria-disabled={isLocked}
        >
          Approve <small id="approve-pays">{formatChange(SHIPPED)}, or an outage</small>
        </button>
        <button
          type="button"
          onClick={decide('block')}
          aria-label="Block, no proof"
          aria-describedby="block-costs"
          aria-disabled={isLocked}
        >
          Block, no proof <small id="block-costs">{formatChange(BLOCKED)} either way</small>
        </button>
      </div>
      <p className="sr" role="status">
        {isSlow ? 'Running both versions…' : note && finding ? spokenOf(finding, left) : ''}
      </p>
    </section>
  );
}
