/**
 * Runs inside the sandbox before any other code. It defines the serializer, which keeps values JSON
 * would lose: undefined, NaN, -0, infinities, bigint. It also removes randomness and Date, which
 * reads the clock and the time zone, because verdicts must repeat.
 */
export const PRELUDE = `
const __serialize = (() => {
  const { stringify } = JSON;
  const { is, keys, getPrototypeOf, prototype } = Object;
  const { isArray } = Array;
  const write = (value, seen) => {
    if (value === null) return 'null';
    if (typeof value === 'undefined') return 'undefined';
    if (typeof value === 'string') return stringify(value);
    if (typeof value === 'boolean') return value ? 'true' : 'false';
    if (typeof value === 'number') return is(value, -0) ? '-0' : '' + value;
    if (typeof value === 'bigint') return value + 'n';
    if (typeof value !== 'object') throw new TypeError('Unsupported value: ' + typeof value);
    if (seen.includes(value)) throw new TypeError('Circular values are not supported');
    const path = [...seen, value];
    if (isArray(value)) {
      const items = [];
      for (let i = 0; i < value.length; i++) items.push(write(value[i], path));
      return '[' + items.join(', ') + ']';
    }
    if (value instanceof Map) return 'new Map(' + write([...value], path) + ')';
    if (value instanceof Set) return 'new Set(' + write([...value], path) + ')';
    const proto = getPrototypeOf(value);
    if (proto !== null && proto !== prototype) throw new TypeError('Unsupported object type');
    const fields = keys(value).map((key) => {
      const name = /^[A-Za-z_$][\\w$]*$/.test(key) && key !== '__proto__' ? key : '[' + stringify(key) + ']';
      return name + ': ' + write(value[key], path);
    });
    return fields.length ? '{ ' + fields.join(', ') + ' }' : '{}';
  };
  return (value) => write(value, []);
})();
Math.random = () => 0.5;
delete globalThis.Date;
`;

/**
 * Removes `eval` and the function constructors. Source text built at run time could nest deeply
 * enough to overflow the browser's stack inside the QuickJS parser.
 */
export const REMOVE_EVAL = `
delete globalThis.eval;
delete globalThis.Function;
for (const f of [() => {}, async () => {}, function* () {}, async function* () {}]) {
  delete Object.getPrototypeOf(f).constructor;
}
`;
