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
  const code = (text: string) => <code {...inWords(language, clip(text))} />;
  return (
    <p className="full">
      {expected.type === 'timeout'
        ? t.bothNeverFinished
        : expected.type === 'return'
          ? t.bothReturned(code(expected.value))
          : t.bothThrew(code(expected.message))}
      {mutation && t.leftInputAs(code(mutation.expected))}
    </p>
  );
}
