import { useState } from 'preact/hooks';
import type { Puzzle } from '../puzzles/types';
import { Diff } from './Diff';
import { useFocusOnMount } from './useFocusOnMount';

/** `isStamped` when the player has just approved it. */
export function RequestSheet({ puzzle, isStamped }: { puzzle: Puzzle; isStamped: boolean }) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  // Matches the narrow layout in request-sheet.css.
  const [wide] = useState(() => matchMedia('(min-width: 43.75rem)').matches);
  const [lead, ...rules] = puzzle.spec.split(/\n+/);
  const params = puzzle.params.map(({ name, type }) => `${name}: ${type}`).join(', ');

  return (
    <article className="sheet request">
      <h1 ref={heading} tabIndex={-1}>
        {puzzle.title}
      </h1>
      <section className="must">
        <h2>What it must do</h2>
        <p>{lead}</p>
      </section>
      <Diff puzzleId={puzzle.id} />
      <section className="says">
        <h2>{puzzle.agent}, the agent who wrote it</h2>
        <p>{puzzle.message}</p>
      </section>
      <details className="rules" open={wide}>
        <summary>Full rules ({rules.length})</summary>
        <ul>
          {rules.map((rule) => (
            <li key={rule}>{rule.replace(/^- /, '')}</li>
          ))}
        </ul>
        <p>
          <code>
            {puzzle.fn}({params})
          </code>
        </p>
      </details>
      {isStamped && (
        <div className="approval" aria-hidden="true">
          <p className="stamp">Approved</p>
        </div>
      )}
    </article>
  );
}
