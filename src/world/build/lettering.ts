/** Letters five dots tall and as wide as they need to be, read row by row from the top. */
const GLYPHS: Record<string, string> = {
  A: '111101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101111', K: '101101110101101', L: '100100100100111', M: '1000111011101011000110001',
  N: '1000111001101011001110001', O: '111101101101111', P: '110101110100100', Q: '111101101111001', R: '110101110101101',
  S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '1000110001101011101110001',
  X: '101101010101101', Y: '101101010010010', Z: '111001010100111',
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111',
  4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001010010',
  ' ': '00000', 8: '111101111101111', 9: '111101111001111',
}; // prettier-ignore

const HEIGHT = 5;

/** An upright run of dots: its column, lowest row and length. */
type Stroke = [column: number, row: number, rows: number];

interface Letter {
  /** Column of the word the letter starts in. */
  left: number;
  width: number;
  strokes: Stroke[];
}

export function spell(word: string): { columns: number; letters: Letter[] } {
  let left = 0;
  const letters = [...word].map((character) => {
    const dots = GLYPHS[character]!;
    const width = dots.length / HEIGHT;
    const strokes: Stroke[] = [];
    for (let column = 0; column < width; column++) {
      for (let row = 0; row < HEIGHT; row++) {
        if (dots[(HEIGHT - 1 - row) * width + column] !== '1') continue;
        const last = strokes.at(-1);
        if (last?.[0] === column && last[1] + last[2] === row) last[2]++;
        else strokes.push([column, row, 1]);
      }
    }
    const letter = { left, width, strokes };
    left += width + 1;
    return letter;
  });
  return { columns: left - 1, letters };
}

/** More letters than this are too small to read from the street. */
const ROOF = 12;
/** Letters that do not come apart into a plain one and an accent. */
const PLAIN: Readonly<Record<string, string>> = { Đ: 'D', Ø: 'O', Ł: 'L', Æ: 'AE', Œ: 'OE' };

/**
 * What the sign says for a name: as many whole words as fit, using only what `GLYPHS` can spell. A name with none of those gets the letters that every pull request here gets.
 */
export function roofName(name: string): string {
  const words = name
    .normalize('NFD')
    .replace(/[\p{M}'’.]/gu, '')
    .toUpperCase()
    .replace(/[ĐØŁÆŒ]/g, (letter) => PLAIN[letter]!)
    .replace(/./gsu, (character) => (character in GLYPHS ? character : ' '))
    .split(' ')
    .filter((word) => word !== '');
  let sign = (words.shift() ?? 'LGTM').slice(0, ROOF);
  for (const word of words) {
    if (sign.length + 1 + word.length > ROOF) break;
    sign += ` ${word}`;
  }
  return sign;
}
