import { drawInput, parseArgs, type Drawing } from '../../drawings';
import { useTexts } from '../language';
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
  const t = useTexts().lanes;
  if (isTyped && !input.trim()) return <p>{t.empty}</p>;
  const args = parseArgs(input);
  const sketch = args && drawInput(drawing, args, names, t);
  if (!sketch) return isTyped && <p>{t.typing}</p>;
  return <Sketch sketch={sketch} />;
}
