import { isPlainText } from './text';

export const NAME_KEY = 'lgtm.name';
export const MAX_NAME_LENGTH = 32;

/** Accessing localStorage can itself throw, so callers pass a getter. */
type GetStorage = () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * A company name as it may be saved and shown: trimmed, 1 to 32 UTF-16 code units and no control
 * characters. Anything else gives `null`. A name is text to show, never markup.
 */
export function cleanName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.trim();
  return name.length > 0 && isPlainText(name, MAX_NAME_LENGTH) ? name : null;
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
  const blank = name === null || name.trim() === '';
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
