import type { CSSProperties } from 'preact';
import type { DiffLine } from '../puzzles/types';
import { IN_ENGLISH, useLanguage } from './language';

const diffs = import.meta.glob<readonly DiffLine[]>('../puzzles/*/index.ts', {
  query: '?diff',
  import: 'default',
  eager: true,
});

const SIGNS = { same: '', removed: '−', added: '+' };

/** The change as one list of lines. Copied text is the new code: the CSS leaves the rest out. */
export function Diff({ puzzleId }: { puzzleId: string }) {
  const { code, texts } = useLanguage();
  const lines = diffs[`../puzzles/${puzzleId}/index.ts`]!;
  return (
    <ol className="diff" aria-label={texts.request.changes}>
      {lines.map((line, index) => (
        <li key={index} className={line.kind}>
          <b aria-hidden="true">{SIGNS[line.kind]}</b>
          <Line line={line} code={code} words={texts.request} />
        </li>
      ))}
    </ol>
  );
}

function Line(props: { line: DiffLine; code: string; words: Record<'removed' | 'added', string> }) {
  const { kind, tokens } = props.line;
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
  const content = pieces.length > 0 ? pieces : <br />;
  if (kind === 'same')
    return (
      <code {...IN_ENGLISH} style={style}>
        {content}
      </code>
    );
  const Change = kind === 'removed' ? 'del' : 'ins';
  return (
    <code {...IN_ENGLISH} style={style}>
      <Change>
        <span className="hidden-words" lang={props.code}>
          {props.words[kind]}
        </span>
        {content}
      </Change>
    </code>
  );
}
