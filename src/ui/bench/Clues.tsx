import type { Clue } from './sandbox';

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
  return (
    <ul className="clues" aria-label="Your clues">
      {tried.toReversed().map((key) => {
        const clue = Object.hasOwn(known, key) ? known[key] : undefined;
        const text = (
          <>
            <span>{key}</span> {clue && <span>both {clue.did.join(' ')}</span>}
          </>
        );
        return (
          <li key={key}>
            {onPick ? (
              <button
                type="button"
                title="Edit this input again"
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
