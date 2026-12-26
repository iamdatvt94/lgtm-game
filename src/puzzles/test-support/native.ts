import { createContext, runInContext } from 'node:vm';
import { PRELUDE } from '../../engine/prelude';

/**
 * Runs trusted puzzle code directly in Node, hundreds of times faster than the sandbox. A separate
 * context keeps the prelude from changing the globals of the test process.
 */
const compileInContext = runInContext(
  `${PRELUDE}
  (source, fn) => {
    const target = new Function(source + '\\n; return ' + fn + ';')();
    return (argsSource) => {
      const args = (0, eval)(argsSource);
      try {
        const value = target(...args);
        return JSON.stringify({ value: __serialize(value), args: __serialize(args) });
      } catch (error) {
        return 'threw ' + error;
      }
    };
  }`,
  createContext({}),
) as (source: string, fn: string) => (argsSource: string) => string;

/** Compiles `fn`. The result takes the source of an argument list and describes what happened. */
export const compile = compileInContext;

/** The value inside a description made by a compiled function. */
export function valueOf(description: string): unknown {
  if (description.startsWith('threw ')) throw new Error(description);
  const { value } = JSON.parse(description) as { value: string };
  return new Function(`return ${value};`)();
}
