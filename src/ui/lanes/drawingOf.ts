import type { Drawing } from '../../drawings';

const files = import.meta.glob<Drawing>('../../puzzles/*/drawing.ts', {
  eager: true,
  import: 'drawing',
});

/** The drawing that a puzzle brings, if it has one. Without it, the pictures are automatic. */
export const drawingOf = (puzzleId: string): Drawing | undefined =>
  files[`../../puzzles/${puzzleId}/drawing.ts`];
