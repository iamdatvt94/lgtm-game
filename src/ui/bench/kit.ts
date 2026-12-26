/**
 * The part of the bench that nobody needs before the first run: the sandbox, and what is known after
 * it. Load it with `kit` from `src/ui/later.ts`. If it does not come, that is one more way for the
 * sandbox to break, and costs nothing.
 */
export { default as css } from './clues.css?inline';
export { Clues } from './Clues';
export { Full } from './Full';
export { sandbox } from './sandbox';
