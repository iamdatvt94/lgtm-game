import { random } from './random';

const STARTS = ['BIT', 'LOOP', 'NULL', 'MERGE', 'HEX', 'PING', 'FORK', 'CRON', 'DIFF', 'YAK'];
/** Endings that real software companies like, such as -LY, -IO, -OPS and -CO, are left out. */
const ENDS = ['HAUS', 'ERY', 'BARN', 'SHED', 'ISH', 'MILL', 'ETTE'];
/** Longer names do not fit on the roof. */
const LONGEST = 8;

/** Vulgar in some language. Each has a stand-in, so that no other seed changes its name. */
const INSTEAD: Readonly<Record<string, string>> = { BITETTE: 'BITBARN' };

const NAMES = STARTS.flatMap((start) => ENDS.map((end) => start + end))
  .filter(({ length }) => length <= LONGEST)
  .map((name) => INSTEAD[name] ?? name);

/** The company a seed runs. Free of Three.js, so a page can use it without loading the world. */
export const companyName = (seed: number): string => random(seed, 'name').pick(NAMES);
