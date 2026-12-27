import type { ComponentChildren } from 'preact';

/** -1 is the old code, above the perforation. 1 is the new code, below it. */
export type Side = -1 | 1;
export const SIDES: Side[] = [-1, 1];

/** Where the paper bends: joined up to `from`, and fully parted at `to`. */
export interface Bend {
  from: number;
  to: number;
}

/** Something printed on a lane at `x`. `draw` gets the middle of the lane. */
export interface Part {
  side: Side;
  /** The item it prints with. */
  index: number;
  x: number;
  draw: (y: number) => ComponentChildren;
  /** Marks the difference, so it appears when the lanes part. */
  isHot?: boolean;
  /** Stands in for a hot part until the lanes part, so that nothing is marked early. */
  isUnmarked?: boolean;
}

export interface Content {
  bend: Bend;
  parts: Part[];
  /** Says which item differs, if there is room. */
  place?: string;
  /** The paper is too narrow for all of it, so something should show the full text. */
  isCut: boolean;
}

/** `size` for text of this many ems in `room`: the largest that fits, else the smallest. */
export const sizeFor = (ems: number, room: number, sizes: number[]): number =>
  sizes.find((size) => ems * size <= room) ?? sizes.at(-1)!;
