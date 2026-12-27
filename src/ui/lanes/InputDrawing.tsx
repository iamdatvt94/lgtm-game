import { drawInput, parseArgs, type Drawing } from '../../drawings';
import { Sketch } from './Sketch';

interface Props {
  /** What the player typed. It is only read, never run. */
  input: string;
  names: readonly string[];
  drawing?: Drawing | undefined;
  /** Whether the player is still typing it. Otherwise there is only a picture, or nothing. */
  isTyped?: boolean;
}

/** What the player is typing, as a picture. Input that is empty or not complete is not a mistake. */
export function InputDrawing({ input, names, drawing, isTyped = true }: Props) {
  if (isTyped && !input.trim()) return <p>Your input is drawn here as you type.</p>;
  const args = parseArgs(input);
  const sketch = args && drawInput(drawing, args, names);
  if (!sketch)
    return isTyped && <p>Still typing? This will be drawn once it is a complete value.</p>;
  return <Sketch sketch={sketch} />;
}
