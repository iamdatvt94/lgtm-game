import { useMemo } from 'preact/hooks';
import { entriesOf, mergeEntries, type DecisionLog } from '../game/log';
import type { GameState } from '../game/shift';
import { puzzles } from '../puzzles';
import { Shield } from './lanes/Shield';
import * as later from './later';
import { useFocusOnMount } from './useFocusOnMount';

interface Props {
  log: DecisionLog;
  daily: GameState;
  leaveLabel: string;
  onLeave(): void;
  onStart: (() => void) | undefined;
}

/** Opens the museum. When its file does not load, or breaks, this says so and the game goes on. */
export function MuseumRoom({ log, daily, leaveLabel, onLeave, onStart }: Props) {
  const [museum, dropMuseum] = later.museum.use();
  const [pictures] = later.pictures.use();
  // The decisions of today hang even when storage refused them.
  const entries = useMemo(
    () => (daily.status === 'intro' ? log.entries : mergeEntries(log.entries, entriesOf(daily))),
    [log, daily],
  );
  if (!museum) return <Closed isWaiting={museum === undefined} {...{ leaveLabel, onLeave }} />;
  return (
    <Shield onBreak={dropMuseum}>
      <museum.Museum {...{ entries, puzzles, pictures, leaveLabel, onLeave, onStart }} />
    </Shield>
  );
}

interface ClosedProps {
  /** The file comes in a moment in most cases, so there is only a heading for the ear until then. */
  isWaiting: boolean;
  leaveLabel: string;
  onLeave(): void;
}

function Closed({ isWaiting, leaveLabel, onLeave }: ClosedProps) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  return (
    <main className="desk">
      <article className={isWaiting ? 'sr' : 'sheet'}>
        <h1 ref={heading} tabIndex={-1}>
          Your bug museum
        </h1>
        <p role="status">
          {!isWaiting && 'The museum did not load. Your bugs are safe in this browser. Try later.'}
        </p>
        {!isWaiting && (
          <button type="button" className="primary" onClick={onLeave}>
            {leaveLabel}
          </button>
        )}
      </article>
    </main>
  );
}
