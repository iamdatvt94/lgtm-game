import type { Puzzle } from '../types';

const before = `function initials(name) {
  let result = '';
  let insideWord = false;
  for (const char of name) {
    if (char === ' ') {
      insideWord = false;
    } else if (!insideWord) {
      result += char.toUpperCase();
      insideWord = true;
    }
  }
  return result;
}`;

const after = `function initials(name) {
  const trimmed = name.trim();
  if (trimmed === '') {
    return '';
  }
  return trimmed
    .split(' ')
    .map((word) => word[0].toUpperCase())
    .join('');
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 1) return "Pass exactly one argument: name.";
  const [name] = args;
  if (typeof name !== "string") return "name must be a string.";
  if (name.length > 40) return "name can be at most 40 characters long.";
  if (!/^[A-Za-z ]*$/.test(name)) {
    return "name can hold only the letters a to z and A to Z, and spaces.";
  }
  return true;
}`;

export const badgeInitials: Puzzle = {
  id: 'badge-initials',
  since: 2,
  title: 'Build badge initials with a chain of string methods',
  agent: 'Method Chain Mei',
  spec: `Returns the initials printed on a conference badge: the first letter of each word of the name, in upper case, in the order of the words, with nothing between them.

- name is 0 to 40 characters long and holds only the letters a to z and A to Z, and spaces.
- A word is a run of letters. Words are separated by one or more spaces, and name may also start or end with spaces.
- If name has no words, the result is an empty string.`,
  message:
    'The loop and its flag are gone. The name is trimmed and split into words, and each word hands over its first letter. A name with nothing in it still gets an empty badge.',
  fn: 'initials',
  params: [{ name: 'name', type: 'string' }],
  exampleInput: '"grace brewster hopper"',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'bug',
  breakingInput: '"Ada  Lovelace"',
  explanation:
    'split(" ") cuts at every single space, so two spaces in a row leave an empty word between them. An empty word has no first letter, so word[0] is undefined and calling toUpperCase on it throws. The old loop treated any run of spaces as one gap.',
  incident:
    'Conference check-in stops at a guest with two spaces in their name, the queue reaches the car park',
  incidentCost: 45_000,
};
