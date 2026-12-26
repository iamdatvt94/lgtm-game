import type { Puzzle } from '../types';

const before = `const PERMISSIONS = [1, 2, 4, 8, 16, 32, 64, 128];

function mayRun(have, need) {
  if (need === 0) {
    return true;
  }
  for (const permission of PERMISSIONS) {
    const required = (need & permission) !== 0;
    const held = (have & permission) !== 0;
    if (required && !held) {
      return false;
    }
  }
  return true;
}`;

const after = `function mayRun(have, need) {
  return (have & need) === need;
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 2) return "Pass exactly two arguments: have, need.";
  const isSet = (value) =>
    Number.isInteger(value) && !Object.is(value, -0) && value >= 0 && value <= 255;
  return args.every(isSet) || "have and need must be whole numbers from 0 to 255.";
}`;

export const permissionFlags: Puzzle = {
  id: 'permission-flags',
  since: 2,
  title: 'Check every permission in one comparison',
  agent: 'Bitwise Boris',
  spec: `Tells whether a user may run an operation. Returns true or false.

- There are eight permissions. Their values are 1, 2, 4, 8, 16, 32, 64 and 128.
- A set of permissions is stored as the sum of its values, each counted at most once. So 0 is the empty set, 5 is the permissions 1 and 4, and 255 is all eight.
- have is the set the user holds, and need is the set the operation requires. Both are whole numbers from 0 to 255.
- The result is true when the user holds every permission in need. Other permissions the user holds make no difference.
- If need is 0, nothing is required and the result is true.`,
  message:
    'Eight checks became one comparison. The loop is gone, and the early return for operations that need nothing went with it.',
  fn: 'mayRun',
  params: [
    { name: 'have', type: 'number' },
    { name: 'need', type: 'number' },
  ],
  exampleInput: '13, 5',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'clean',
  explanation:
    'have & need keeps exactly the required permissions that the user also holds, and drops everything else in have. That equals need only when no required permission is missing. When need is 0 both sides are 0, so the result is true, as the spec says.',
};
