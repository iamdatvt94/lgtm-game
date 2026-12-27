import type { CSSProperties } from 'preact';
import type { DiffLine } from '../puzzles/types';

const diffs = import.meta.glob<readonly DiffLine[]>('../puzzles/*/index.ts', {
  query: '?diff',
  import: 'default',
  eager: true,
});

const SIGNS = { same: '', removed: '−', added: '+' };

/** The change as one list of lines. Copied text is the new code: the CSS leaves the rest out. */
export function Diff({ puzzleId }: { puzzleId: string }) {
  const lines = diffs[`../puzzles/${puzzleId}/index.ts`]!;
  return (
    <ol className="diff" aria-label="Changes, line by line">
      {lines.map((line, index) => (
        <li key={index} className={line.kind}>
          <b aria-hidden="true">{SIGNS[line.kind]}</b>
          <Line {...line} />
        </li>
      ))}
    </ol>
  );
}

function Line({ kind, tokens }: DiffLine) {
  const [first = ''] = tokens;
  const indent = typeof first === 'string' ? first.length - first.trimStart().length : 0;
  // Preact sets this through the CSSOM, which the Content-Security-Policy allows.
  const style = { '--indent': indent } as CSSProperties;
  const pieces = tokens.map((token, index) =>
    typeof token === 'string' ? (
      token
    ) : (
      <span key={index} className={token[0]}>
        {token[1]}
      </span>
    ),
  );
  // Without the <br>, an empty line is left out when the code is copied.
  const code = pieces.length > 0 ? pieces : <br />;
  if (kind === 'same') return <code style={style}>{code}</code>;
  const Change = kind === 'removed' ? 'del' : 'ins';
  return (
    <code style={style}>
      <Change>
        <span className="hidden-words">{kind === 'removed' ? 'Removed: ' : 'Added: '}</span>
        {code}
      </Change>
    </code>
  );
}
