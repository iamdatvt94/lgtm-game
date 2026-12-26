import type { QuickJSWASMModule } from 'quickjs-emscripten-core';
import { PRELUDE, REMOVE_EVAL } from './prelude';
import { discardQuickJS } from './quickjs';
import { TOO_SLOW, type JudgeRequest, type JudgeResult, type Outcome } from './types';

export const MAX_INPUT_LENGTH = 2_000;
/** Generous for real answers, and keeps the literal cheap to check and to show. */
const MAX_LITERAL_LENGTH = 100_000;
const MAX_NESTING = 50;
const MAX_MESSAGE_LENGTH = 200;

interface Limits {
  /** Refuses a single huge request. The size of the module's memory is what limits the total. */
  memory: number;
  /**
   * Counts only the stack QuickJS keeps in WebAssembly memory. The browser's own stack grows with it
   * and differs between machines, so this must run out first. In a Chrome worker the browser's
   * stack ran out at 41 KiB in the worst case found, `JSON.stringify` on a value thousands of levels
   * deep, and at 114 KiB or more for functions that call themselves.
   */
  stack: number;
  /**
   * QuickJS polls the interrupt handler after a fixed number of calls and jumps. Counting polls
   * instead of reading a clock makes a timeout depend on the code alone, so every player gets the
   * same verdict.
   */
  polls: number;
}

const CODE_LIMITS: Limits = { memory: 32 * 1024 * 1024, stack: 24 * 1024, polls: 300 };
/** Building arguments needs little, and tighter limits answer hostile input sooner. */
const INPUT_LIMITS: Limits = { memory: 8 * 1024 * 1024, stack: 16 * 1024, polls: 100 };

type Evaluation = { ok: true; value: string } | { ok: false; timeout: boolean; message: string };

/**
 * Evaluates an expression that yields a string, in a runtime that is thrown away afterwards.
 * Throws only when QuickJS itself fails, for example because the browser's stack ran out.
 */
function evaluate(quickjs: QuickJSWASMModule, expression: string, limits: Limits): Evaluation {
  try {
    const runtime = quickjs.newRuntime();
    runtime.setMemoryLimit(limits.memory);
    runtime.setMaxStackSize(limits.stack);
    let polls = 0;
    runtime.setInterruptHandler(() => ++polls > limits.polls);
    const context = runtime.newContext();
    const result = context.evalCode(`${PRELUDE}${REMOVE_EVAL}${expression}`, 'sandbox.js');
    const timeout = polls > limits.polls;
    const evaluation: Evaluation = result.error
      ? { ok: false, timeout, message: describe(context.dump(result.error)) }
      : { ok: true, value: context.getString(result.value) };
    result.dispose();
    context.dispose();
    runtime.dispose();
    return evaluation;
  } catch (error) {
    // The exception skipped QuickJS's own cleanup, so neither the runtime nor the module is usable.
    discardQuickJS();
    throw error;
  }
}

/** `error` is whatever the code threw, so nothing about its shape can be assumed. */
function describe(error: unknown): string {
  let text = 'The code threw a value that is not an error.';
  if (typeof error !== 'object') {
    // QuickJS dumps a value it cannot write as JSON, such as a very deep array, as a string that
    // may be empty.
    text = String(error).trim() || text;
  } else if (error && 'message' in error && typeof error.message === 'string') {
    const name = 'name' in error && typeof error.name === 'string' ? error.name : 'Error';
    text = `${name}: ${error.message}`;
  }
  return text.length > MAX_MESSAGE_LENGTH ? `${text.slice(0, MAX_MESSAGE_LENGTH)}…` : text;
}

/** Calls `fn` from `source`. `args` must be the output of `__serialize`, never raw player text. */
function call(quickjs: QuickJSWASMModule, source: string, fn: string, args: string): Outcome {
  const result = evaluate(
    quickjs,
    `(() => {
      const args = ${args};
      const target = (() => { ${source}\n; return ${fn}; })();
      const value = target(...args);
      return JSON.stringify({ type: 'return', value: __serialize(value), args: __serialize(args) });
    })()`,
    CODE_LIMITS,
  );
  if (result.ok) return JSON.parse(result.value) as Outcome;
  return result.timeout ? { type: 'timeout' } : { type: 'throw', message: result.message };
}

function sameOutcome(a: Outcome, b: Outcome): boolean {
  if (a.type === 'return' && b.type === 'return') return a.value === b.value && a.args === b.args;
  // Error wording is an implementation detail. Whether the call failed is not.
  return a.type === b.type;
}

const invalid = (reason: string) => ({ kind: 'invalid', reason }) as const;

/**
 * The start of a script up to its first regular expression, template, division or HTML comment.
 * A comment can be skipped, because the text before it is only strings, comments and code without
 * a slash. There `/*` and `//` always start a comment, which ends at the first end mark or line break.
 */
const SIMPLE_CODE =
  /^(?:(?!<!--|-->)[^"'/`]|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\/\*.*?\*\/|\/\/[^\n\r\u2028\u2029]*)*/s;
const STRING_OR_COMMENT =
  /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\/\*.*?\*\/|\/\/[^\n\r\u2028\u2029]*/gs;

/**
 * Why brackets in JavaScript text may nest too deeply, if they may. The QuickJS parser recurses for
 * each bracket without checking its stack limit. Finding the end of a regular expression or template
 * takes a real parser, so after the first one every opening bracket counts as nested.
 */
function nestingProblem(text: string): string | undefined {
  const simple = SIMPLE_CODE.exec(text)?.[0] ?? '';
  let depth = 0;
  for (const character of simple.replace(STRING_OR_COMMENT, '')) {
    if ('([{'.includes(character)) depth++;
    else if (')]}'.includes(character)) depth = Math.max(0, depth - 1);
    if (depth > MAX_NESTING) return 'That input is nested too deeply.';
  }
  const unchecked = text.slice(simple.length).match(/[([{]/g)?.length ?? 0;
  return depth + unchecked > MAX_NESTING
    ? 'The nesting of that input cannot be checked. Use fewer brackets, above all after a / or a template.'
    : undefined;
}

/** One token that `__serialize` can write. Sticky, so that a check stops at the first mismatch. */
const LITERAL_TOKEN =
  /"(?:[^"\\]|\\.)*"|new (?:Map|Set)\(|(?:null|undefined|true|false|NaN)\b|[A-Za-z_$][\w$]*(?=: )|-?(?:Infinity\b|\d+(?:\.\d+)?(?:e[+-]?\d+)?n?)|[[\]{}):, ]/y;

/**
 * Whether text is made only of literal tokens. Such text cannot assign or name a global, but it is
 * not harmless: `{ [{ toString: []["pop"] }]: 1 }` calls a built-in. It may only run in a runtime
 * that is then discarded.
 */
function isLiteral(text: string): boolean {
  let depth = 0;
  LITERAL_TOKEN.lastIndex = 0;
  while (LITERAL_TOKEN.lastIndex < text.length) {
    const token = LITERAL_TOKEN.exec(text)?.[0];
    if (token === undefined) return false;
    if (/^(?:[[{]|new )/.test(token)) depth++;
    else if (/^[\]})]/.test(token)) depth--;
    if (depth > MAX_NESTING) return false;
  }
  return true;
}

/** Turns player text into the canonical source of an argument list, or explains why it cannot. */
function readArguments(
  quickjs: QuickJSWASMModule,
  text: string,
): string | ReturnType<typeof invalid> {
  // Player text runs alone in its own runtime, but it can break out of this wrapper or replace the
  // built-ins the serializer uses. Its output is therefore untrusted until it is proven to be data.
  const raw = evaluate(quickjs, `(() => __serialize([\n${text}\n]))()`, INPUT_LIMITS);
  if (!raw.ok) return invalid(raw.timeout ? TOO_SLOW : raw.message);
  if (raw.value.length > MAX_LITERAL_LENGTH) return invalid('That input is too large.');

  // Safety comes from this step: a clean runtime reads the literal and is discarded, and only what
  // its own untouched serializer wrote reaches the code under review.
  const parsed = isLiteral(raw.value)
    ? evaluate(
        quickjs,
        `(() => { const args = ${raw.value}; return Array.isArray(args) ? __serialize(args) : ''; })()`,
        CODE_LIMITS,
      )
    : undefined;
  return parsed?.ok && parsed.value !== ''
    ? parsed.value
    : invalid('That input is not a list of plain values.');
}

/** `onInputRead` runs once the player's text is done, before any puzzle code runs. */
export function judge(
  quickjs: QuickJSWASMModule,
  request: JudgeRequest,
  onInputRead?: () => void,
): JudgeResult {
  const text = request.input.trim();
  if (text.length > MAX_INPUT_LENGTH) {
    return invalid(`Keep the input under ${MAX_INPUT_LENGTH} characters.`);
  }
  const problem = nestingProblem(text);
  if (problem !== undefined) return invalid(problem);

  let args: ReturnType<typeof readArguments>;
  try {
    args = readArguments(quickjs, text);
  } catch {
    return invalid('That input is too complex to run.');
  }
  if (typeof args !== 'string') return args;
  onInputRead?.();

  const accepted = call(quickjs, request.accepts, 'accepts', args);
  if (accepted.type !== 'return') {
    return invalid('That input does not match the parameters.');
  }
  if (accepted.value !== 'true') {
    const reason: unknown = accepted.value.startsWith('"') ? JSON.parse(accepted.value) : null;
    return invalid(typeof reason === 'string' ? reason : 'That input is outside the spec.');
  }

  const input = args.slice(1, -1);
  const expected = call(quickjs, request.reference, request.fn, args);
  const actual = call(quickjs, request.after, request.fn, args);
  return sameOutcome(expected, actual)
    ? { kind: 'same', input, expected }
    : { kind: 'different', input, expected, actual };
}
