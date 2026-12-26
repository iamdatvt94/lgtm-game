import type { QuickJSWASMModule } from 'quickjs-emscripten-core';
import { PRELUDE } from './prelude';
import type { JudgeRequest, JudgeResult, Outcome } from './types';

export const MAX_INPUT_LENGTH = 2_000;
const MEMORY_LIMIT = 32 * 1024 * 1024;
const STACK_LIMIT = 256 * 1024;
/**
 * QuickJS polls the interrupt handler as it executes bytecode. Counting polls instead of reading a
 * clock makes a timeout depend on the code alone, so every player gets the same verdict.
 */
const MAX_INTERRUPT_POLLS = 300;

/** Generous for real answers, and keeps the literal cheap to check and to show. */
const MAX_LITERAL_LENGTH = 100_000;
/**
 * Every token `__serialize` can write. There are no operators, dots or free identifiers, and
 * parentheses open only after `new Map` and `new Set`, so matching text is data and cannot act.
 */
const LITERAL_TOKEN =
  /"(?:[^"\\]|\\.)*"|new (?:Map|Set)\(|\b(?:null|undefined|true|false|NaN|Infinity)\b|[A-Za-z_$][\w$]*(?=: )|\d+(?:\.\d+)?(?:e[+-]?\d+)?n?|[-[\]{}):, ]/g;

type Evaluation = { ok: true; value: string } | { ok: false; timeout: boolean; message: string };

/** Evaluates an expression that yields a string, in a runtime that is thrown away afterwards. */
function evaluate(quickjs: QuickJSWASMModule, expression: string): Evaluation {
  const runtime = quickjs.newRuntime();
  try {
    runtime.setMemoryLimit(MEMORY_LIMIT);
    runtime.setMaxStackSize(STACK_LIMIT);
    let polls = 0;
    runtime.setInterruptHandler(() => ++polls > MAX_INTERRUPT_POLLS);
    const context = runtime.newContext();
    try {
      const result = context.evalCode(`${PRELUDE}\n${expression}`, 'sandbox.js');
      if (result.error) {
        const error: unknown = context.dump(result.error);
        result.error.dispose();
        return { ok: false, timeout: polls > MAX_INTERRUPT_POLLS, message: describe(error) };
      }
      const value = context.getString(result.value);
      result.value.dispose();
      return { ok: true, value };
    } finally {
      context.dispose();
    }
  } finally {
    runtime.dispose();
  }
}

function describe(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const name = 'name' in error ? String(error.name) : 'Error';
    return `${name}: ${String(error.message)}`;
  }
  return String(error);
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
  );
  if (result.ok) return JSON.parse(result.value) as Outcome;
  return result.timeout ? { type: 'timeout' } : { type: 'throw', message: result.message };
}

function sameOutcome(a: Outcome, b: Outcome): boolean {
  if (a.type === 'return' && b.type === 'return') return a.value === b.value && a.args === b.args;
  // Error wording is an implementation detail. Whether the call failed is not.
  return a.type === b.type;
}

export function judge(quickjs: QuickJSWASMModule, request: JudgeRequest): JudgeResult {
  const text = request.input.trim();
  if (text.length > MAX_INPUT_LENGTH) {
    return { kind: 'invalid', reason: `Keep the input under ${MAX_INPUT_LENGTH} characters.` };
  }

  // Player text runs alone in its own runtime, but it can break out of this wrapper or replace the
  // built-ins the serializer uses. Its output is therefore untrusted until it is proven to be data.
  const raw = evaluate(quickjs, `(() => __serialize([\n${text}\n]))()`);
  if (!raw.ok) {
    return {
      kind: 'invalid',
      reason: raw.timeout ? 'That input takes too long to build.' : raw.message,
    };
  }
  if (raw.value.length > MAX_LITERAL_LENGTH) {
    return { kind: 'invalid', reason: 'That input is too large.' };
  }
  if (raw.value.replace(LITERAL_TOKEN, '') !== '') {
    return { kind: 'invalid', reason: 'That input is not a list of plain values.' };
  }
  // A clean runtime writes the literal again, so only canonical text reaches the code under review.
  const parsed = evaluate(
    quickjs,
    `(() => { const args = ${raw.value}; return Array.isArray(args) ? __serialize(args) : ''; })()`,
  );
  if (!parsed.ok || parsed.value === '') {
    return { kind: 'invalid', reason: 'That input is not a list of plain values.' };
  }
  const args = parsed.value;

  const accepted = call(quickjs, request.accepts, 'accepts', args);
  if (accepted.type !== 'return') {
    return { kind: 'invalid', reason: 'That input does not match the parameters.' };
  }
  if (accepted.value !== 'true') {
    const reason: unknown = accepted.value.startsWith('"') ? JSON.parse(accepted.value) : null;
    return {
      kind: 'invalid',
      reason: typeof reason === 'string' ? reason : 'That input is outside the spec.',
    };
  }

  const input = args.slice(1, -1);
  const expected = call(quickjs, request.reference, request.fn, args);
  const actual = call(quickjs, request.after, request.fn, args);
  return sameOutcome(expected, actual)
    ? { kind: 'same', input, expected }
    : { kind: 'different', input, expected, actual };
}
