/**
 * How a puzzle draws its input and its results. A drawing returns plain data, and `src/ui` turns it
 * into a picture. Return `null` for a value you cannot draw, and the game draws it automatically.
 */
export interface Drawing {
  /**
   * Draws what the player typed, before Run. Arguments are NOT validated: expect any type, and too
   * few or too many. Show only what the spec and the input say. Anything more is a hint.
   */
  input?(...args: unknown[]): Sketch | null;
  /** Draws one returned value. Called once per lane: for the old code and for the new code. */
  output?(value: unknown): Print | null;
  /**
   * Every word of its own that the drawing can show, for the translations. `#` stands for a number.
   * Names of parameters and units such as `s` are not words. A test finds one that is missing.
   */
  words?: readonly string[];
}

/** What a picture says when it has no value to show. English unless the page gives its own. */
export interface Words {
  throws(message: string): string;
  neverFinishes: string;
  /** The name of an argument that the function does not have. */
  extra(number: number): string;
}

/** A picture of the input. `aside` is a short note beside it, such as "limit 3". */
export type Sketch =
  /** Moments in time. `ruler` is a length from the spec to measure them against, such as 60 s. */
  | { kind: 'timeline'; at: number[]; unit: string; ruler?: number; aside?: string }
  /** One bar for each number. */
  | { kind: 'bars'; values: number[]; aside?: string }
  /** Ranges, each written as [start, end]. */
  | { kind: 'spans'; list: [number, number][] }
  /** A clock face with `of` steps, such as 24 hours. A mark with `hand` is drawn as the clock's hand. */
  | { kind: 'dial'; of: number; marks: { at: number; label: string; hand?: boolean }[] }
  /** `count` things to pack, beside containers that hold `sizes` things each. */
  | { kind: 'units'; count: number; sizes: number[]; unit: string; container: string }
  /** Named rows of text. The automatic drawing for anything that is not a list of numbers. */
  | { kind: 'cells'; rows: { name: string; items: string[] }[] };

/** One lane of the result. The lanes part at the first item that differs. */
export type Print =
  /** A yes or no for each item. `yes` and `no` name the two answers, `each` names one item. */
  | { kind: 'marks'; items: { on: boolean; text: string }[]; yes: string; no: string; each: string }
  /** Any other list, one cell for each item. */
  | { kind: 'list'; items: { text: string }[] }
  /** One value. `pile` also draws that many small boxes, for a value that counts things. */
  | { kind: 'token'; text: string; icon?: 'bell' | 'bell-off' | 'problem'; pile?: number };
