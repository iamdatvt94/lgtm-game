import type { Puzzle } from '../types';

const before = `function leaderboardPage(scores, page, pageSize) {
  const ranked = scores.slice();
  ranked.sort((a, b) => b - a);
  const first = (page - 1) * pageSize;
  const last = Math.min(first + pageSize, ranked.length);
  const rows = [];
  for (let i = first; i < last; i++) {
    rows.push(ranked[i]);
  }
  return rows;
}`;

const after = `function leaderboardPage(scores, page, pageSize) {
  const first = (page - 1) * pageSize;
  return scores.sort((a, b) => b - a).slice(first, first + pageSize);
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 3) return "Pass exactly three arguments: scores, page, pageSize.";
  const [scores, page, pageSize] = args;
  if (!Array.isArray(scores)) return "scores must be a list of numbers.";
  if (scores.length > 30) return "scores can hold at most 30 numbers.";
  for (const score of scores) {
    if (!Number.isInteger(score) || Object.is(score, -0) || score < 0 || score > 9999) {
      return "Each score must be a whole number from 0 to 9999.";
    }
  }
  const isCount = (value) => Number.isInteger(value) && value >= 1 && value <= 10;
  if (!isCount(page)) return "page must be a whole number from 1 to 10.";
  if (!isCount(pageSize)) return "pageSize must be a whole number from 1 to 10.";
  return true;
}`;

export const leaderboardPage: Puzzle = {
  id: 'leaderboard-page',
  since: 2,
  title: 'Leaderboard pages: one slice instead of a loop',
  agent: 'Terse Teresa',
  spec: `Returns one page of a leaderboard. The leaderboard shows the scores from highest to lowest, cut into pages.

- scores holds 0 to 30 whole numbers from 0 to 9999, in any order. Equal scores are allowed, and each one takes its own row.
- pageSize is the number of rows on a page, from 1 to 10. page is the page number, from 1 to 10. Page 1 starts with the highest score.
- The last page can be shorter than pageSize. A page after the last one is an empty list.
- The result is a new list. The function must not change scores.`,
  message:
    'The loop that copied one row at a time is now a single slice. slice does not mind when a page runs past the end, so the Math.min went too. Nine lines became two, and I am working on the second one.',
  fn: 'leaderboardPage',
  params: [
    { name: 'scores', type: 'number[]' },
    { name: 'page', type: 'number' },
    { name: 'pageSize', type: 'number' },
  ],
  exampleInput: '[980, 870, 870, 640, 500, 320, 150], 2, 3',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'bug',
  breakingInput: '[1, 2], 1, 1',
  explanation:
    'The page that comes back is always right, but sort() works in place: it reorders the scores list that the caller passed in, and the spec says scores must not change. The old code sorted a copy. slice only copies the page, after the original is already reordered.',
  incident:
    'Leaderboard sorts the scores but not the names, first player to sign up is now champion',
  incidentCost: 70_000,
};
