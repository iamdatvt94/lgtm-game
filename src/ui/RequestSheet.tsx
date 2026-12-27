import { useState } from 'preact/hooks';
import type { Puzzle } from '../puzzles/types';
import { Diff } from './Diff';
import { IN_ENGLISH, textsOf, useLanguage } from './language';
import { useFocusOnMount } from './useFocusOnMount';

/** `isStamped` when the player has just approved it. */
export function RequestSheet({ puzzle, isStamped }: { puzzle: Puzzle; isStamped: boolean }) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  // Matches the narrow layout in request-sheet.css.
  const [wide] = useState(() => matchMedia('(min-width: 43.75rem)').matches);
  const language = useLanguage();
  const t = language.texts.request;
  const { title, spec, message, lang } = textsOf(language, puzzle);
  const [lead, ...rules] = spec.split(/\n+/);
  const params = puzzle.params.map(({ name, type }) => `${name}: ${type}`).join(', ');

  return (
    <article className="sheet request">
      <h1 ref={heading} tabIndex={-1} lang={lang}>
        {title}
      </h1>
      <section className="must">
        {lang !== language.code && <p>{t.onlyEnglish}</p>}
        <h2>{t.must}</h2>
        <p lang={lang}>{lead}</p>
      </section>
      <Diff puzzleId={puzzle.id} />
      <section className="says">
        <h2>{t.wroteIt(<span {...IN_ENGLISH}>{puzzle.agent}</span>)}</h2>
        <p lang={lang}>{message}</p>
      </section>
      <details className="rules" open={wide}>
        <summary>{t.rules(rules.length)}</summary>
        <ul lang={lang}>
          {rules.map((rule) => (
            <li key={rule}>{rule.replace(/^- /, '')}</li>
          ))}
        </ul>
        <p>
          <code {...IN_ENGLISH}>
            {puzzle.fn}({params})
          </code>
        </p>
      </details>
      {isStamped && (
        <div className="approval" aria-hidden="true">
          <p className="stamp">{t.approved}</p>
        </div>
      )}
    </article>
  );
}
