/**
 * Reads what the player typed, and what the sandbox returned, without running it. It knows a strict
 * subset of JavaScript literals and gives `null` for everything else, so that a picture never shows
 * a value that the sandbox reads differently.
 */

/** As long as the longest input that the sandbox takes. This also limits the size of every list. */
const MAX_LENGTH = 2_000;
const MAX_NESTING = 10;

/**
 * One string, number, name or bracket. Numbers have no leading zeros and no `_`. Strings hold any
 * character from the space up, and the two ranges leave out the backslash between them.
 */
const TOKEN =
  /[ \t\r\n]*((["'])(?:\\(?:[bfnrt"'\\]|u[\da-fA-F]{4})|(?!\2)[ -[\]-\u{10ffff}])*\2|-?(?:(?:(?:0|[1-9]\d*)(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|Infinity|NaN)|[A-Za-z_$][\w$]*|[[\]{}:,])[ \t\r\n]*/uy;
/** Half of a character pair. The sandbox replaces it on the way in. */
const LONE_SURROGATE = /[\ud800-\udfff]/u;

const WORDS: Record<string, unknown> = { true: true, false: false, null: null, undefined };
const ESCAPES: Record<string, string> = { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' };

/** The arguments in `source`, such as `[1, 2], "a"`, or `null` when they are not all plain values. */
export function parseArgs(source: string): unknown[] | null {
  if (source.length > MAX_LENGTH || LONE_SURROGATE.test(source)) return null;
  const tokens: string[] = [];
  for (TOKEN.lastIndex = 0; TOKEN.lastIndex < source.length;) {
    const token = TOKEN.exec(source)?.[1];
    if (!token) return /\S/.test(source) ? null : [];
    tokens.push(token);
  }
  let at = 0;

  const fail = (): never => {
    throw new SyntaxError();
  };
  const isString = (token = '') => /^["']/.test(token);
  const unquote = (token: string) =>
    token
      .slice(1, -1)
      .replace(/\\(?:u(.{4})|(.))/g, (_, hex: string | undefined, character: string) =>
        hex ? String.fromCharCode(parseInt(hex, 16)) : (ESCAPES[character] ?? character),
      );

  /** Reads items up to `close`. The arguments themselves end where the tokens do. */
  const items = (close: string | undefined, read: () => void) => {
    while (tokens[at] !== close) {
      read();
      if (tokens[at] !== close && tokens[at++] !== ',') fail();
    }
    at++;
  };

  const value = (depth: number): unknown => {
    const token = tokens[at++] ?? fail();
    if (depth > MAX_NESTING) fail();
    if (token === '[') {
      const list: unknown[] = [];
      items(']', () => list.push(value(depth + 1)));
      return list;
    }
    if (token === '{') {
      const object: Record<string, unknown> = {};
      items('}', () => {
        let key = tokens[at++] ?? fail();
        if (key === '[') {
          key = tokens[at++] ?? fail();
          if (!isString(key) || tokens[at++] !== ']') fail();
        }
        if (isString(key)) key = unquote(key);
        else if (!/^[A-Za-z_$]/.test(key)) fail();
        // `__proto__` sets the prototype in some spellings and a field in others.
        if (key === '__proto__' || tokens[at++] !== ':') fail();
        object[key] = value(depth + 1);
      });
      return object;
    }
    if (isString(token)) return unquote(token);
    if (Object.hasOwn(WORDS, token)) return WORDS[token];
    const number = Number(token);
    return Number.isNaN(number) && !/^-?NaN$/.test(token) ? fail() : number;
  };

  try {
    const args: unknown[] = [];
    items(undefined, () => args.push(value(0)));
    return args;
  } catch {
    return null;
  }
}

/** Writes a value the way the sandbox writes it, so that a picture and the text beside it agree. */
export function show(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(show).join(', ')}]`;
  if (typeof value === 'object' && value) {
    const fields = Object.entries(value).map(([key, field]) => `${name(key)}: ${show(field)}`);
    return fields.length ? `{ ${fields.join(', ')} }` : '{}';
  }
  return Object.is(value, -0) ? '-0' : String(value);
}

/** The name of a field as source text: `email`, or `["e-mail"]`. */
export const name = (key: string): string =>
  /^[A-Za-z_$][\w$]*$/.test(key) ? key : `[${JSON.stringify(key)}]`;
