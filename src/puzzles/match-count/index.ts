import type { Puzzle } from '../types';

const before = `function countMatches(text, term) {
  let count = 0;
  let index = text.indexOf(term);
  while (index !== -1) {
    count += 1;
    index = text.indexOf(term, index + term.length);
  }
  return count;
}`;

const after = `function countMatches(text, term) {
  const matches = text.match(new RegExp(term, 'g'));
  return matches === null ? 0 : matches.length;
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 2) return "Pass exactly two arguments: text, term.";
  const [text, term] = args;
  const isPrintable = (value) => /^[ -~]*$/.test(value);
  if (typeof text !== "string" || text.length > 80 || !isPrintable(text)) {
    return "text must be a string of 0 to 80 printable ASCII characters.";
  }
  if (typeof term !== "string" || term.length < 1 || term.length > 6 || !isPrintable(term)) {
    return "term must be a string of 1 to 6 printable ASCII characters.";
  }
  return true;
}`;

export const matchCount: Puzzle = {
  id: 'match-count',
  since: 2,
  title: 'Count search matches with a regular expression',
  agent: 'Greppy',
  spec: `Counts how many times a search term appears in a line of text. The number is shown next to each search result.

- text is 0 to 80 characters long and term is 1 to 6 characters long. Both hold only printable ASCII characters (codes 32 to 126, from the space to ~).
- Only exact copies of term count. Upper and lower case letters are different.
- Matches are found from left to right and do not overlap: after a match, the search goes on right behind it. So "aa" is found 2 times in "aaaaa".`,
  message:
    'The hand-written search loop is gone. The regular expression engine does the scanning now, the g flag makes it find every match, and no match at all is still 0.',
  fn: 'countMatches',
  params: [
    { name: 'text', type: 'string' },
    { name: 'term', type: 'string' },
  ],
  exampleInput: '"the cat sat on the mat", "at"',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'bug',
  breakingInput: '"We write C++ and Rust", "C++"',
  explanation:
    'new RegExp(term) reads the term as a pattern, not as plain text. In "C++" the second + has nothing to repeat, so building the pattern throws. Other terms fail quietly: "1.5" also counts "125", because a dot matches any character.',
  incident:
    'Careers page search crashes on "C++", applicants assume it is the first interview question',
  incidentCost: 60_000,
};
