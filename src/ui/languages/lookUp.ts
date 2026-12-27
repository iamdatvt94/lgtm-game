type Table = Readonly<Record<string, string>>;

/**
 * The translation of a sentence by its exact English text. When there is none, `#` in the table
 * stands for any whole number, and the translation gets the numbers of the sentence in their order.
 */
export function lookUp(table: Table, text: string): string | undefined {
  if (Object.hasOwn(table, text)) return table[text];
  const numbers = text.match(/\d+/g);
  const key = text.replace(/\d+/g, '#');
  if (!numbers || !Object.hasOwn(table, key)) return undefined;
  return table[key]!.replace(/#/g, () => numbers.shift() ?? '#');
}
