import type { Puzzle } from '../types';

const before = `function startMinute(hour, minute, period) {
  let hour24;
  if (period === "AM") {
    hour24 = hour === 12 ? 0 : hour;
  } else {
    hour24 = hour === 12 ? 12 : hour + 12;
  }
  return hour24 * 60 + minute;
}`;

const after = `function startMinute(hour, minute, period) {
  const isAfternoon = period === "PM" && hour < 12;
  const hour24 = isAfternoon ? hour + 12 : hour;
  return hour24 * 60 + minute;
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 3) return "Pass exactly three arguments: hour, minute, period.";
  const [hour, minute, period] = args;
  if (!Number.isInteger(hour) || hour < 1 || hour > 12) {
    return "hour must be a whole number from 1 to 12.";
  }
  if (!Number.isInteger(minute) || Object.is(minute, -0) || minute < 0 || minute > 59) {
    return "minute must be a whole number from 0 to 59.";
  }
  if (period !== "AM" && period !== "PM") {
    return 'period must be "AM" or "PM", in capital letters.';
  }
  return true;
}`;

export const jobStart: Puzzle = {
  id: 'job-start',
  since: 2,
  title: 'Shorten the 12-hour clock conversion for scheduled jobs',
  agent: 'One-Liner Lena',
  spec: `Converts the start time of a scheduled job from a 12-hour clock to minutes since midnight, from 0 to 1439.

- hour is a whole number from 1 to 12. minute is a whole number from 0 to 59. period is "AM" or "PM", in capital letters.
- The AM half of the day starts at midnight, which is written 12:00 AM. It runs from 12:00 AM to 12:59 AM, and then from 1:00 AM to 11:59 AM.
- The PM half starts at noon, which is written 12:00 PM. It runs from 12:00 PM to 12:59 PM, and then from 1:00 PM to 11:59 PM.`,
  message:
    'Four branches to read two letters. Only the afternoon needs 12 extra hours, so that is now the only thing the code asks about.',
  fn: 'startMinute',
  params: [
    { name: 'hour', type: 'number' },
    { name: 'minute', type: 'number' },
    { name: 'period', type: '"AM" | "PM"' },
  ],
  exampleInput: '7, 30, "AM"',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'bug',
  breakingInput: '12, 30, "AM"',
  explanation:
    'The new code leaves 12 PM alone, which is right, but it also leaves 12 AM alone. The hour after midnight is written with a 12 and must become hour 0, so a job set for 12:30 AM now starts at 12:30 in the afternoon.',
  incident: 'Nightly backup starts at noon and takes the lunch rush down with it',
  incidentCost: 70_000,
};
