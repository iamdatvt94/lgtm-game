import type { Puzzle } from '../types';

const before = `function isLeapYear(year) {
  if (year % 400 === 0) return true;
  if (year % 100 === 0) return false;
  return year % 4 === 0;
}

function daysInMonth(year, month) {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function dayOfYear(year, month, day) {
  let total = day;
  for (let m = 1; m < month; m++) {
    total += daysInMonth(year, m);
  }
  return total;
}`;

const after = `// Days before the first of each month, in a year with 365 days.
const DAYS_BEFORE = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];

function dayOfYear(year, month, day) {
  const leapDay = month > 2 && year % 4 === 0 ? 1 : 0;
  return DAYS_BEFORE[month - 1] + day + leapDay;
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 3) return "Pass exactly three arguments: year, month, day.";
  const [year, month, day] = args;
  const isWhole = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
  if (!isWhole(year, 2000, 2199)) return "year must be a whole number from 2000 to 2199.";
  if (!isWhole(month, 1, 12)) return "month must be a whole number from 1 to 12.";
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = month === 2 ? (leap ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31;
  if (!isWhole(day, 1, days)) {
    return "day must be a whole number from 1 to " + days + " in that month.";
  }
  return true;
}`;

export const dayOfYear: Puzzle = {
  id: 'day-of-year',
  since: 2,
  title: 'Look up dayOfYear in a table instead of looping',
  agent: 'Constant Connie',
  spec: `Returns the day of the year that the factory prints on every carton: 1 for 1 January, and 365 or 366 for 31 December.

- year is a whole number from 2000 to 2199. month is a whole number from 1 to 12.
- day is a whole number from 1 to the number of days in that month.
- April, June, September and November have 30 days. February has 29 days in a leap year and 28 in any other year. The other months have 31 days.
- A year that can be divided by 4 is a leap year. But a year that can be divided by 100 is a leap year only if it can also be divided by 400.`,
  message:
    'The packing line calls this for every carton, and every call walked through the calendar month by month. The calendar does not change that often, so I wrote it down once.',
  fn: 'dayOfYear',
  params: [
    { name: 'year', type: 'number' },
    { name: 'month', type: 'number' },
    { name: 'day', type: 'number' },
  ],
  exampleInput: '2024, 3, 1',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'bug',
  breakingInput: '2100, 3, 1',
  explanation:
    'The old code knew that a year divisible by 100 is a leap year only if it is also divisible by 400. The new code only asks whether the year is divisible by 4, so it gives 2100 a 29 February that does not exist. Every date from 1 March to 31 December 2100 comes out one day too high.',
  incident: 'Factory insists 2100 has 366 days, recalls the wrong day of yoghurt',
  incidentCost: 80_000,
};
