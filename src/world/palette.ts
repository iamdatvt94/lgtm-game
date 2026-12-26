/** Paper, green and red come from the interface; the rest is mixed to sit beside them. */
export const PAGE = 0x24403a;
export const PAPER = 0xf6f1e1;
export const YELLOW = 0xf7dd7a;
export const PINK = 0xf2b3bb;
export const INK = 0x18231f;
export const GREEN = 0x14564a;
export const LEAF = 0x5f9a4e;
export const LEAF_DARK = 0x37703f;
/** Reserved for incidents and bugs. */
export const RED = 0xd11f33;
export const WOOD = 0xb67f4c;
export const WOOD_DARK = 0x70482f;
export const STEEL = 0x8ea39b;
export const STEEL_DARK = 0x40544e;
export const CARD = 0xc99f6b;
export const SOOT = 0x15140f;

export const LAMP = 0xffd9a0;
export const SCREEN = 0x8ff0c4;

/** Painted walls: upper colour, wainscot, floor. */
const SCHEMES = [
  { wall: 0xe9dfc3, dado: 0x2f6f60, floor: 0xc79f78 },
  { wall: 0xb9d0bd, dado: 0x1f5a52, floor: 0xd0ab80 },
  { wall: 0xebc3b4, dado: 0x7c4a50, floor: 0xbf9b7c },
  { wall: 0xefd696, dado: 0x5d7440, floor: 0xb58a68 },
  { wall: 0xb4ccd6, dado: 0x3a5f75, floor: 0xcaa37c },
] as const;

export const ROBOTS = [0xefc14f, 0xf0a3a6, 0x7fc4b2, 0xe9e2cf, 0x8bb4d6] as const;
const SKINS = [0xf1c7a3, 0xd9a074, 0xa9714b, 0x7a4c33] as const;
const HAIRS = [0x2a1d18, 0x6b3f23, 0xc58a3d, 0x9b9a92, 0x35404a] as const;
const MUGS = [0xf7dd7a, 0xf2b3bb, 0xf6f1e1, 0x7fc4b2] as const;

const at = <T>(items: readonly T[], amount: number) => items[Math.floor(amount * items.length)]!;

export const scheme = (amount: number) => at(SCHEMES, amount);
export const skin = (amount: number) => at(SKINS, amount);
export const hair = (amount: number) => at(HAIRS, amount);
export const mugColour = (amount: number) => at(MUGS, amount);
