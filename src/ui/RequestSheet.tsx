import type { Puzzle } from '../puzzles/types';
import { Diff } from './Diff';
import { useFocusOnMount } from './useFocusOnMount';

export function RequestSheet({ puzzle }: { puzzle: Puzzle }) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const params = puzzle.params.map(({ name, type }) => `${name}: ${type}`).join(', ');

  return (
    <article className="sheet">
      <header className="form-head">
        <span>Request for human approval</span>
        <span>White copy: reviewer</span>
      </header>
      <h1 ref={heading} tabIndex={-1}>
        {puzzle.title}
      </h1>
      <dl className="fields">
        <div>
          <dt>Message from {puzzle.agent}</dt>
          <dd>{puzzle.message}</dd>
        </div>
        <div>
          <dt>What the code must do</dt>
          <dd>{puzzle.spec}</dd>
        </div>
        <div>
          <dt>Signature</dt>
          <dd>
            <code>
              {puzzle.fn}({params})
            </code>
          </dd>
        </div>
      </dl>
      <h2>Changes</h2>
      <Diff before={puzzle.before} after={puzzle.after} />
    </article>
  );
}
