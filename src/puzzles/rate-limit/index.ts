import type { Puzzle } from '../types';

const before = `function checkRequests(times, limit) {
  const allowed = [];
  return times.map((time) => {
    const recent = allowed.filter((t) => t > time - 60);
    if (recent.length >= limit) {
      return false;
    }
    allowed.push(time);
    return true;
  });
}`;

const after = `function checkRequests(times, limit) {
  let windowStart = -Infinity;
  let used = 0;
  return times.map((time) => {
    if (time - windowStart >= 60) {
      windowStart = time;
      used = 0;
    }
    if (used >= limit) {
      return false;
    }
    used += 1;
    return true;
  });
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 2) return "Pass exactly two arguments: times, limit.";
  const [times, limit] = args;
  if (!Array.isArray(times)) return "times must be a list of numbers.";
  if (times.length > 30) return "times can hold at most 30 numbers.";
  let previous = 0;
  for (const time of times) {
    if (!Number.isInteger(time) || Object.is(time, -0) || time < 0 || time > 3600) {
      return "Each time must be a whole number from 0 to 3600.";
    }
    if (time < previous) return "times must be in ascending order.";
    previous = time;
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 10) {
    return "limit must be a whole number from 1 to 10.";
  }
  return true;
}`;

export const rateLimit: Puzzle = {
  id: 'rate-limit',
  since: 1,
  title: 'Rate limiter: stop storing every request',
  agent: 'Memory Marie',
  spec: `Decides which requests from one client are allowed. Returns a list with true (allowed) or false (refused) for each request, in order.

- times holds the second at which each request arrived: 0 to 30 whole numbers from 0 to 3600, in ascending order. Equal times are fine and are handled in list order.
- A request at second t is refused if limit or more earlier requests were allowed at a second greater than t - 60. Otherwise it is allowed.
- Refused requests do not count towards the limit.
- limit is a whole number from 1 to 10.`,
  message:
    'We kept a list of every allowed request just to count it. Now there is one counter and one timestamp, and memory use no longer depends on how popular we are.',
  fn: 'checkRequests',
  params: [
    { name: 'times', type: 'number[]' },
    { name: 'limit', type: 'number' },
  ],
  exampleInput: '[0, 10, 20, 90], 2',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'bug',
  breakingInput: '[0, 50, 60, 70], 2',
  explanation:
    'The spec looks back 60 seconds from every request. The new code resets its counter 60 seconds after a window opened and forgets requests made late in that window. With a limit of 2, requests at 0, 50, 60 and 70 all pass, although 50, 60 and 70 are only 20 seconds apart.',
  incident: 'Rate limiter defeated by a client with a sense of timing',
  incidentCost: 90_000,
};
