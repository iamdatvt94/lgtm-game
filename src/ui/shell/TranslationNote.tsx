import { LANGUAGES, useLanguage } from '../language';
import { gapAfter } from '../sentences';

const NEW_ISSUE = 'https://github.com/iamdatvt94/lgtm-game/issues/new';

/** Asks people who speak the language for better texts. The link tells GitHub the language only. */
export function TranslationNote() {
  const { code, texts } = useLanguage();
  if (code === 'en') return null;
  const { name } = LANGUAGES.find((one) => one.code === code)!;
  // `language` is the id of a field in .github/ISSUE_TEMPLATE/translation.yml.
  const query = new URLSearchParams({
    template: 'translation.yml',
    title: `[${code}] `,
    language: `${name} (${code})`,
  });
  return (
    <p className="translation">
      {texts.language.isNew}
      {gapAfter(texts.language.isNew)}
      <a href={`${NEW_ISSUE}?${query}`} target="_blank" rel="noreferrer">
        {texts.language.suggest}
      </a>
    </p>
  );
}
