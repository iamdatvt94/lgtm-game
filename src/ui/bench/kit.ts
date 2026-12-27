/**
 * What nobody needs before the first run: the sandbox, what the bench shows after a run, and the
 * sounds with their switch. Load it with `kit` from `src/ui/later.ts`. If it does not come, that is one more way for the
 * sandbox to break, and costs nothing.
 */
import clues from './clues.css?inline';
import soundCss from '../shell/sound.css?inline';

export const css = clues + soundCss;
export { sound } from '../../sound';
export { SoundSwitch } from '../shell/SoundSwitch';
export { Clues } from './Clues';
export { dock } from './dock';
export { Full } from './Full';
export { isWholePress } from './press';
export { isStill, smoothly } from './smoothly';
export { sandbox } from './sandbox';
