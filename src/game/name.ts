import { isPlainText } from './text';

export const NAME_KEY = 'lgtm.name';
export const MAX_NAME_LENGTH = 32;

/** Accessing localStorage can itself throw, so callers pass a getter. */
type GetStorage = () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Whether nothing in `text` can be seen: no text, space, or only characters without a shape. */
export const isBlank = (text: string) =>
  /^[\s\p{Cf}\p{Default_Ignorable_Code_Point}\u2800]*$/u.test(text);

/** As much of `text` as a name may hold, in whole characters: an emoji may be many code units. */
export function fitName(text: string): string {
  if (text.length <= MAX_NAME_LENGTH) return text;
  const characters =
    'Segmenter' in Intl
      ? Array.from(new Intl.Segmenter('en').segment(text), ({ segment }) => segment)
      : [...text];
  let name = '';
  for (const character of characters) {
    if (name.length + character.length > MAX_NAME_LENGTH) break;
    name += character;
  }
  return name;
}

/** Characters that turn the direction of the text around them, so a name could read as another. */
const TURNS_TEXT = /[\u202a-\u202e\u2066-\u2069]/;

/**
 * A company name as it may be saved and shown: trimmed, 1 to 32 UTF-16 code units and no control
 * characters, characters that turn the text, half emoji or names that cannot be seen. Anything else
 * gives `null`. A name is text to show, never markup.
 */
export function cleanName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.trim();
  const isName =
    !isBlank(name) &&
    !TURNS_TEXT.test(name) &&
    !/\p{Cs}/u.test(name) &&
    isPlainText(name, MAX_NAME_LENGTH);
  return isName ? name : null;
}

/** The name the player chose, or `null` when the seed gives the name. */
export function loadName(storage: GetStorage = () => localStorage): string | null {
  try {
    return cleanName(storage().getItem(NAME_KEY));
  } catch {
    return null;
  }
}

/**
 * Saves the name the player chose. `null` or blank text removes it, and the seed names the company
 * again. Returns `false`, and changes nothing, when the name is not allowed or storage refuses.
 */
export function saveName(name: string | null, storage: GetStorage = () => localStorage): boolean {
  const blank = name === null || isBlank(name);
  const clean = cleanName(name);
  if (!blank && clean === null) return false;
  try {
    if (clean === null) storage().removeItem(NAME_KEY);
    else storage().setItem(NAME_KEY, clean);
    return true;
  } catch {
    return false;
  }
}
