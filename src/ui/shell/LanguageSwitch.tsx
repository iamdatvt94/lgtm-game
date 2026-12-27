import { LANGUAGES, useTexts, type Choice } from '../language';

/** A list of the languages, each in its own words. With English alone there is nothing to choose. */
export function LanguageSwitch({ wanted, failed, choose }: Choice) {
  const t = useTexts().language;
  if (LANGUAGES.length < 2) return null;
  return (
    <div className="language">
      <label>
        <span>{t.label}</span>
        <select value={wanted} onChange={({ currentTarget }) => choose(currentTarget.value)}>
          {LANGUAGES.map(({ code, name }) => (
            <option key={code} value={code} lang={code}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <p role="status">{failed !== null && t.failed(failed)}</p>
    </div>
  );
}
