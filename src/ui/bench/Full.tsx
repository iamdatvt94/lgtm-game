import { clip } from '../../game/comparison';
import { useLanguage } from '../language';
import { inWords } from '../results';
import type { Match } from './sandbox';

/** What both versions did, as text. It shows when the lanes cannot show all of it. */
export function Full({ match }: { match: Match }) {
  const language = useLanguage();
  const t = language.texts.bench;
  const { expected } = match.result;
  const { mutation } = match.comparison;
  const code = (text: string) => <code {...inWords(language, text)} />;
  return (
    <p className="full">
      {expected.type === 'timeout'
        ? t.bothNeverFinished
        : expected.type === 'return'
          ? t.bothReturned(code(clip(expected.value)))
          : t.bothThrew(code(clip(expected.message)))}
      {/* The comparison has shortened this one already. */}
      {mutation && t.leftInputAs(code(mutation.expected))}
    </p>
  );
}
