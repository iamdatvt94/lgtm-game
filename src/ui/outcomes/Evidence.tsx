import type { ComponentChildren } from 'preact';
import type { Comparison } from '../../game/comparison';
import type { Proof } from '../bench/sandbox';
import type { OutcomeProps } from './Outcome';

interface Props extends Pick<OutcomeProps, 'puzzle' | 'pictures' | 'dropPictures'> {
  input: string;
  /** `undefined` until the sandbox has answered, and `null` when it cannot. */
  proof: Proof | null | undefined;
  /** The same in words. */
  comparison: Comparison | undefined;
  /** Stands beside the words. */
  children?: ComponentChildren;
}

/** The input and what both versions did with it: drawn, and then all of it as text. */
export function Evidence(props: Props) {
  const { puzzle, pictures, dropPictures, input, proof, comparison, children } = props;
  const drawing = pictures?.drawingOf(puzzle.id);
  const names = puzzle.params.map(({ name }) => name);
  const { mutation } = comparison ?? {};
  return (
    <>
      {pictures && proof !== null && (
        <pictures.Shield onBreak={dropPictures}>
          <div className="drawn-proof">
            <pictures.InputDrawing
              input={proof?.result.input ?? input}
              names={names}
              drawing={drawing}
              isTyped={false}
            />
          </div>
          <pictures.Lanes result={proof?.result ?? null} drawing={drawing} size="evidence" />
        </pictures.Shield>
      )}
      <div className="facts">
        <dl>
          <Row name="Input" code={`${puzzle.fn}(${input})`} />
          {(comparison || proof === undefined) && (
            <>
              <Row name="Old code" code={comparison?.expected} />
              <Row name="New code" code={comparison?.actual} />
            </>
          )}
          {mutation && (
            <>
              <Row name="Input after the old code" code={mutation.expected} />
              <Row name="Input after the new code" code={mutation.actual} />
            </>
          )}
        </dl>
        {children && <div>{children}</div>}
      </div>
    </>
  );
}

/** `code` is text from the player or the sandbox. It is shown, and nothing else. */
const Row = ({ name, code }: { name: string; code: string | undefined }) => (
  <div>
    <dt>{name}</dt>
    <dd>
      <code>{code}</code>
    </dd>
  </div>
);
