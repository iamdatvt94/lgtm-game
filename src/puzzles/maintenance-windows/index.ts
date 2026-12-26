import type { Puzzle } from '../types';

const before = `function mergeWindows(windows) {
  const sorted = [...windows].sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [start, end] of sorted) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
}`;

const after = `function mergeWindows(windows) {
  const events = [];
  for (const [start, end] of windows) {
    events.push({ time: start, change: 1 }, { time: end, change: -1 });
  }
  events.sort((a, b) => a.time - b.time || b.change - a.change);

  const merged = [];
  let open = 0;
  let openedAt = 0;
  for (const { time, change } of events) {
    if (open === 0) openedAt = time;
    open += change;
    if (open === 0) merged.push([openedAt, time]);
  }
  return merged;
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 1) return "Pass exactly one argument: windows.";
  const [windows] = args;
  if (!Array.isArray(windows)) return "windows must be a list of [start, end] pairs.";
  if (windows.length > 20) return "windows can hold at most 20 pairs.";
  const isMinute = (value) =>
    Number.isInteger(value) && !Object.is(value, -0) && value >= 0 && value <= 1440;
  for (const pair of windows) {
    if (!Array.isArray(pair) || pair.length !== 2) return "Each window must be a [start, end] pair.";
    const [start, end] = pair;
    if (!isMinute(start) || !isMinute(end)) {
      return "start and end must be whole numbers from 0 to 1440.";
    }
    if (start >= end) return "Each window must start before it ends.";
  }
  return true;
}`;

export const maintenanceWindows: Puzzle = {
  id: 'maintenance-windows',
  since: 1,
  title: 'Merge maintenance windows by counting open ones',
  agent: 'Sweepy',
  spec: `Combines maintenance windows into the shortest list that covers the same time.

- Each window is a pair [start, end] in whole minutes from 0 to 1440, with start before end.
- Windows that overlap, or that touch because one ends at the minute another starts, become one window.
- The result is ordered by start. The input holds 0 to 20 windows in any order, may contain duplicates, and must not be modified.`,
  message:
    'Walks through the day and counts how many windows are open. When the count reaches zero, a merged window is done. The status page wants that count next, so this saves us a second rewrite.',
  fn: 'mergeWindows',
  params: [{ name: 'windows', type: '[number, number][]' }],
  exampleInput: '[[60, 120], [90, 150], [300, 360]]',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'clean',
  explanation:
    'The risky moment is when one window ends as another starts. The sort puts starts (+1) before ends (-1) at the same minute, so the count never touches zero there and the windows stay joined. Nested and duplicate windows only push the count higher.',
};
