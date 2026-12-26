/**
 * C0 and C1 control characters, DEL, and the two Unicode line separators. None of them belongs in a
 * line of saved text, and some of them change how the text around them is displayed.
 */
const isControl = (code: number) =>
  code < 0x20 || (code >= 0x7f && code <= 0x9f) || code === 0x2028 || code === 0x2029;

/** Whether `value` is text of at most `maxLength` UTF-16 code units without control characters. */
export function isPlainText(value: unknown, maxLength: number): value is string {
  if (typeof value !== 'string' || value.length > maxLength) return false;
  for (let index = 0; index < value.length; index++) {
    if (isControl(value.charCodeAt(index))) return false;
  }
  return true;
}
