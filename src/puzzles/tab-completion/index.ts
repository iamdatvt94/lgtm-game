import type { Puzzle } from '../types';

const before = `function commonPrefix(names) {
  if (names.length === 0) {
    return '';
  }
  let prefix = names[0];
  for (const name of names) {
    while (!name.startsWith(prefix)) {
      prefix = prefix.slice(0, -1);
    }
  }
  return prefix;
}`;

const after = `function commonPrefix(names) {
  if (names.length === 0) {
    return '';
  }
  const sorted = [...names].sort();
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  let length = 0;
  while (length < first.length && first[length] === last[length]) {
    length += 1;
  }
  return first.slice(0, length);
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 1) return "Pass exactly one argument: names.";
  const [names] = args;
  if (!Array.isArray(names)) return "names must be a list of strings.";
  if (names.length > 10) return "names can hold at most 10 strings.";
  for (const name of names) {
    if (typeof name !== "string") return "names must be a list of strings.";
    if (name.length > 20 || !/^[ -~]*$/.test(name)) {
      return "Each name must be 0 to 20 printable ASCII characters long.";
    }
  }
  return true;
}`;

export const tabCompletion: Puzzle = {
  id: 'tab-completion',
  since: 2,
  title: 'Tab completion: sort the names and compare two of them',
  agent: 'Sortimer',
  spec: `Returns what the Tab key fills in on the command line: the longest text that every name in the list starts with.

- names holds 0 to 10 strings. Each is 0 to 20 characters long and holds only printable ASCII characters (codes 32 to 126, from the space to ~).
- Upper and lower case letters are different.
- A list with one name gives that name. If the names do not all start with the same character, or the list is empty, the result is an empty string.
- names must not be changed.`,
  message:
    'The loop over every name is gone. After sorting, the two names that differ the most sit at the two ends, so only the first and the last are compared. The names in between have been told they are no longer needed.',
  fn: 'commonPrefix',
  params: [{ name: 'names', type: 'string[]' }],
  exampleInput: '["checkout", "cherry-pick", "check-ignore"]',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'clean',
  explanation:
    'In a sorted list every name lies between the first and the last one. A name that lies between two strings with a shared prefix must start with that prefix too, so the two ends decide the answer. The sort runs on a copy, so names is not changed, and it compares character codes, which is the same on every machine.',
};
