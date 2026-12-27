import type { ComponentType } from 'preact';
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import type { Drawing } from '../../drawings';
import type { LogEntry } from '../../game/log';
import type { Puzzle, PuzzleTexts } from '../../puzzles/types';
import { useTexts } from '../language';
import { sentences } from '../sentences';
import type { LanesProps, Shield } from '../lanes';
import { Bug } from './Bug';
import { exhibitsOf } from './exhibits';
import { useProofs } from './useProofs';

/** What the museum uses of `src/ui/lanes`, which loads on its own. */
export interface Pictures {
  Lanes: ComponentType<LanesProps>;
  Shield: typeof Shield;
  drawingOf?(puzzleId: string, words?: PuzzleTexts['words']): Drawing | undefined;
}

export interface MuseumProps {
  /** The entries of the decision log. The museum only reads them, and stores nothing. */
  entries: readonly LogEntry[];
  /** Every puzzle of this build, retired ones too. */
  puzzles: readonly Puzzle[];
  /** Without it the frames stay empty, and the result is still there in words. */
  pictures: Pictures | null | undefined;
  /** For example `Back to the report`. */
  leaveLabel: string;
  onLeave(): void;
  /** Only when a shift can start now. The empty museum then offers it. */
  onStart?: (() => void) | undefined;
}

/** Every bug that the player caught or let through. */
export function Museum(props: MuseumProps) {
  const { entries, puzzles, pictures, leaveLabel, onLeave, onStart } = props;
  const t = useTexts().museum;
  const heading = useRef<HTMLHeadingElement>(null);
  // Not `useFocusOnMount`: one more file shared with the first screen makes the build put Preact in a
  // file of its own, which makes the first screen larger.
  useLayoutEffect(() => heading.current?.focus(), []);
  const exhibits = useMemo(() => exhibitsOf(entries, puzzles), [entries, puzzles]);
  const { proofs, prove } = useProofs(exhibits);

  const hung = exhibits.filter(({ key }) => proofs[key] !== null);
  const caught = hung.filter(({ how }) => how === 'caught').length;

  return (
    <main className="museum">
      <header>
        <div>
          <h1 ref={heading} tabIndex={-1}>
            {t.title}
          </h1>
          <p>{sentences(hung.length > 0 && t.count(caught, hung.length - caught), t.onlyHere)}</p>
        </div>
        <button type="button" onClick={onLeave}>
          {leaveLabel}
        </button>
      </header>
      {hung.length > 0 ? (
        <ul className="wall">
          {hung.map((exhibit) => (
            <Bug
              key={exhibit.key}
              exhibit={exhibit}
              proof={proofs[exhibit.key] ?? undefined}
              pictures={pictures}
              prove={async () => {
                // Not every browser gives the focus to a button that is clicked.
                if ((await prove(exhibit)) === null) heading.current?.focus();
              }}
              onFocusLost={() => heading.current?.focus()}
            />
          ))}
        </ul>
      ) : (
        <section className="bare">
          <h2>{t.empty}</h2>
          <p>{t.emptyLead}</p>
          {onStart && (
            <button type="button" className="primary" onClick={onStart}>
              {t.start}
            </button>
          )}
        </section>
      )}
    </main>
  );
}
