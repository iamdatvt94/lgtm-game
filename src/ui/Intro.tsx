import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { formatChange } from '../game/money';
import { fitName } from '../game/name';
import { TranslationNote } from './shell/TranslationNote';
import { useTexts } from './language';
import { BLOCKED, BROKEN, MISS, SHIFT_LENGTH, SHIPPED } from '../game/rules';

interface Props {
  company: string;
  /** Gets whatever is in the field. Blank text gives the company its first name back. */
  onRename(name: string): void;
  onStart(): void;
  /** Stands beside the button that starts the shift. */
  children?: ComponentChildren;
}

export function Intro({ company, onRename, onStart, children }: Props) {
  const t = useTexts().intro;
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <main className="intro">
      <div>
        <h1>{t.title}</h1>
        <p className="lead">{t.lead(SHIFT_LENGTH)}</p>
        <div className="start">
          <button type="button" onClick={onStart}>
            {t.start}
          </button>
          <p>{t.noAccount}</p>
          {children}
        </div>
        <TranslationNote />
      </div>
      <aside className="sheet">
        <table>
          <caption>{t.worth}</caption>
          <tbody>
            {[
              [t.breaks, formatChange(BROKEN)],
              [t.ships, formatChange(SHIPPED)],
              [t.misses, formatChange(MISS)],
              [t.blocks, formatChange(BLOCKED)],
              [t.outage, t.outageWorth],
            ].map(([what, worth]) => (
              <tr key={what}>
                <th scope="row">{what}</th>
                <td>{worth}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <label htmlFor="company">{t.name}</label>
        <input
          id="company"
          autoComplete="off"
          spellcheck={false}
          value={draft ?? company}
          onInput={({ currentTarget: field }) => {
            // `maxLength` would cut an emoji in half.
            const name = fitName(field.value);
            // Preact leaves the field alone when the draft stays the same, so cut the text here too.
            if (field.value !== name) field.value = name;
            setDraft(name);
            onRename(name);
          }}
          // The field ends up with the name that is in use, also after a name that is not allowed.
          onBlur={() => setDraft(null)}
        />
      </aside>
    </main>
  );
}
