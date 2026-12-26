import type { Puzzle } from '../types';

const before = `function isQuiet(hour, start, end) {
  if (start === end) {
    return false;
  }
  if (start < end) {
    return hour >= start && hour < end;
  }
  return hour >= start || hour < end;
}`;

const after = `function isQuiet(hour, start, end) {
  const sinceStart = (hour - start + 24) % 24;
  const duration = (end - start + 24) % 24;
  return sinceStart < duration;
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 3) return "Pass exactly three arguments: hour, start, end.";
  const isHour = (value) =>
    Number.isInteger(value) && !Object.is(value, -0) && value >= 0 && value <= 23;
  return args.every(isHour) || "hour, start and end must be whole numbers from 0 to 23.";
}`;

export const quietHours: Puzzle = {
  id: 'quiet-hours',
  since: 1,
  title: 'Remove the special cases from isQuiet',
  agent: 'Branchless Dave',
  spec: `Tells whether notifications are muted at a given hour. Hours are whole numbers from 0 to 23.

- Quiet hours begin at start and last until end. The start hour is quiet, the end hour is not.
- If end is earlier than start, quiet hours run past midnight and finish the next day.
- If start and end are equal, there are no quiet hours.`,
  message:
    'A day is a circle, so I treated it like one. The midnight case and the equal case are gone because they were never special.',
  fn: 'isQuiet',
  params: [
    { name: 'hour', type: 'number' },
    { name: 'start', type: 'number' },
    { name: 'end', type: 'number' },
  ],
  exampleInput: '14, 9, 17',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'clean',
  explanation:
    'Both sides are distances walked clockwise from start, and adding 24 keeps them from going negative. An hour is quiet exactly when it is reached before end. If start equals end the duration is 0, and no distance is below 0, so nothing is quiet.',
};
