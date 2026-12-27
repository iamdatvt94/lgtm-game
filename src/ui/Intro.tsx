import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { formatChange } from '../game/money';
import { fitName } from '../game/name';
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
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <main className="intro">
      <div>
        <h1>You are the last human code reviewer.</h1>
        <p className="lead">
          Everyone else here is an AI agent. Tonight they want you to approve {SHIFT_LENGTH} pull
          requests. Read each change, then approve it or type an input that breaks it.
        </p>
        <div className="start">
          <button type="button" onClick={onStart}>
            Start the shift
          </button>
          <p>No account.</p>
          {children}
        </div>
      </div>
      <aside className="sheet">
        <table>
          <caption>What your judgement is worth</caption>
          <tbody>
            {[
              ['Break a bad change', formatChange(BROKEN)],
              ['Approve a good change', formatChange(SHIPPED)],
              ['Try an input, find nothing', formatChange(MISS)],
              ['Block, no proof', formatChange(BLOCKED)],
              ['Approve a bug', 'You will read about it'],
            ].map(([what, worth]) => (
              <tr key={what}>
                <th scope="row">{what}</th>
                <td>{worth}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <label htmlFor="company">Name your company</label>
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
