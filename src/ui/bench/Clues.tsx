import { IN_ENGLISH, useTexts } from '../language';
import type { Clue } from './sandbox';
import { clueOf } from './words';

interface Props {
  /** Inputs that missed, oldest first, as the shift keeps them. */
  tried: readonly string[];
  known: Readonly<Record<string, Clue>>;
  isLocked: boolean;
  /** Puts an input back in the field. Missing when there is no field any more. */
  onPick?: ((input: string) => void) | undefined;
}

/** Every miss of this request, newest first, with what both versions did. */
export function Clues({ tried, known, isLocked, onPick }: Props) {
  const t = useTexts().bench;
  return (
    <ul className="clues" aria-label={t.clues}>
      {tried.toReversed().map((key) => {
        const clue = Object.hasOwn(known, key) ? known[key] : undefined;
        const text = (
          <>
            <span {...IN_ENGLISH}>{key}</span> {clue && <span>{clueOf(t, clue.outcome)}</span>}
          </>
        );
        return (
          <li key={key}>
            {onPick ? (
              <button
                type="button"
                title={t.editAgain}
                aria-disabled={isLocked}
                onClick={() => isLocked || onPick(clue?.input ?? key)}
              >
                {text}
              </button>
            ) : (
              <p>{text}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
