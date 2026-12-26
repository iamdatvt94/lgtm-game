/** @import { DiffLine, Token, TokenKind } from '../../src/puzzles/types' */

const KEYWORDS = new Set(
  (
    'async await break case catch class const continue default delete do else extends false finally ' +
    'for function if in instanceof let new null of return static super switch this throw true try ' +
    'typeof undefined var void while yield'
  ).split(' '),
);
const NUMBER_NAMES = new Set(['Infinity', 'NaN']);
/** Keywords that end a value, so that a slash after them divides. */
const VALUES = new Set(['false', 'null', 'super', 'this', 'true', 'undefined']);

const SPACE = /\s+/y;
const COMMENT = /\/\/[^\n]*|\/\*[^]*?(?:\*\/|$)/y;
const QUOTED = /'(?:\\[^]|[^\\'\n])*'?|"(?:\\[^]|[^\\"\n])*"?/y;
const TEMPLATE_TEXT = /(?:\\[^]|\$(?!\{)|[^\\`$])*(?:`|\$\{|$)/y;
const REGEX = /\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\/\w*/y;
const NUMBER = /0[xob][\da-f_]+n?|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:e[+-]?\d+)?n?/iy;
const WORD = /[\p{ID_Start}$_#][\p{ID_Continue}$]*/uy;

/**
 * Splits JavaScript into coloured pieces. Joined, the pieces are always exactly the source. Without
 * a parser, a regular expression straight after `)` or `}` is read as a division. That can only
 * give a wrong colour, never wrong text.
 *
 * @param {string} source
 * @returns {Token[]}
 */
export function tokenize(source) {
  /** @type {Token[]} */
  const tokens = [];
  /**
   * For each open `${`, the number of braces still open inside it.
   * @type {number[]}
   */
  const holes = [];
  let at = 0;
  /** True where a value has just ended, so that a slash divides. */
  let afterValue = false;
  let afterDot = false;

  const match = (/** @type {RegExp} */ pattern) => {
    pattern.lastIndex = at;
    return pattern.exec(source)?.[0];
  };
  /** @type {(text: string, kind?: TokenKind) => void} */
  const push = (text, kind) => {
    at += text.length;
    const last = tokens.at(-1);
    if (kind) tokens.push([kind, text]);
    else if (typeof last === 'string') tokens[tokens.length - 1] = last + text;
    else tokens.push(text);
  };
  /**
   * Reads template text up to its end or the next `${`. `opening` is the backtick, if there is one.
   * @type {(opening: string) => void}
   */
  const template = (opening) => {
    at += opening.length;
    const text = opening + (match(TEMPLATE_TEXT) ?? '');
    at -= opening.length;
    const opens = text.endsWith('${');
    const string = opens ? text.slice(0, -2) : text;
    if (string) push(string, 'string');
    if (opens) {
      push('${');
      holes.push(0);
    }
    afterValue = !opens;
  };
  const countBrace = (/** @type {number} */ change) => {
    const open = holes.pop();
    if (open !== undefined) holes.push(open + change);
  };

  while (at < source.length) {
    const space = match(SPACE);
    if (space) {
      push(space);
      continue;
    }
    const comment = match(COMMENT);
    if (comment) {
      push(comment, 'comment');
      continue;
    }

    const char = source.charAt(at);
    const wasAfterDot = afterDot;
    afterDot = false;
    const literal = match(QUOTED) ?? (afterValue ? undefined : match(REGEX));
    const number = match(NUMBER);
    const word = match(WORD);
    if (literal) {
      push(literal, 'string');
      afterValue = true;
    } else if (char === '`') {
      template('`');
    } else if (char === '}' && holes.at(-1) === 0) {
      holes.pop();
      push('}');
      template('');
    } else if (number) {
      push(number, 'number');
      afterValue = true;
    } else if (word) {
      const isName = wasAfterDot || !KEYWORDS.has(word);
      push(word, !isName ? 'keyword' : NUMBER_NAMES.has(word) ? 'number' : undefined);
      afterValue = isName || VALUES.has(word);
    } else if (source.startsWith('++', at) || source.startsWith('--', at)) {
      // `i++` still ends a value, and `++` before a value is never followed by a slash.
      push(char + char);
    } else {
      if (char === '{') countBrace(1);
      if (char === '}') countBrace(-1);
      const spread = source.startsWith('...', at);
      push(spread ? '...' : char);
      afterDot = char === '.' && !spread;
      afterValue = char === ')' || char === ']' || char === '}';
    }
  }
  return tokens;
}

/**
 * Tokens of each line. A comment or template literal over several lines colours each of them.
 *
 * @param {string} source
 */
function tokenLines(source) {
  /** @type {Token[]} */
  let line = [];
  const lines = [line];
  for (const token of tokenize(source)) {
    const kind = typeof token === 'string' ? undefined : token[0];
    const text = typeof token === 'string' ? token : token[1];
    for (const [index, part] of text.split('\n').entries()) {
      if (index > 0) lines.push((line = []));
      if (part) line.push(kind ? [kind, part] : part);
    }
  }
  return lines;
}

/**
 * The shortest line diff. In a changed place, the removed lines come before the added ones.
 *
 * @param {string} before
 * @param {string} after
 */
export function diffLines(before, after) {
  const old = before.split('\n');
  const now = after.split('\n');
  const oldTokens = tokenLines(before);
  const nowTokens = tokenLines(after);

  /** At [i][j], the most lines that `old` from i and `now` from j can share, in order. */
  const common = Array.from({ length: old.length + 1 }, () =>
    Array.from({ length: now.length + 1 }, () => 0),
  );
  const shared = (/** @type {number} */ i, /** @type {number} */ j) => common[i]?.[j] ?? 0;
  for (let i = old.length - 1; i >= 0; i--) {
    for (let j = now.length - 1; j >= 0; j--) {
      const most =
        old[i] === now[j] ? shared(i + 1, j + 1) + 1 : Math.max(shared(i + 1, j), shared(i, j + 1));
      common[i]?.splice(j, 1, most);
    }
  }

  /** @type {DiffLine[]} */
  const lines = [];
  let i = 0;
  let j = 0;
  while (i < old.length || j < now.length) {
    const moreOld = i < old.length;
    const moreNow = j < now.length;
    if (moreOld && moreNow && old[i] === now[j]) {
      lines.push({ kind: 'same', tokens: nowTokens[j] ?? [] });
      i++;
      j++;
    } else if (moreOld && (!moreNow || shared(i + 1, j) >= shared(i, j + 1))) {
      lines.push({ kind: 'removed', tokens: oldTokens[i++] ?? [] });
    } else {
      lines.push({ kind: 'added', tokens: nowTokens[j++] ?? [] });
    }
  }
  return lines;
}
