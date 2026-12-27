import type { PuzzleTexts } from '../types';

export default {
  title: '二重ループなしで座席表を作る',
  spec: `1 回の上映の座席表を作り、行のリストを返す。各行は、座席ごとに数を 1 つ持つリスト。埋まっている席は 1、空いている席は 0。

- rows は行の数で、1 以上 6 以下の整数。seatsPerRow は各行の座席の数で、1 以上 8 以下の整数。
- taken は 0〜10 個の [row, seat] のペア。行と座席の番号は 0 から始まるので、row は 0 以上 rows - 1 以下、seat は 0 以上 seatsPerRow - 1 以下。
- 同じ座席が 2 回以上出てきてもよい。その場合も、埋まっている席は 1 のまま。
- taken に出てこない座席は、すべて空いている。taken を変更してはならない。`,
  message:
    '二重ループに 7 行も使って、書いているのは 0 が並んだ表だけでした。fill なら 1 行です。埋まった席に印を付ける部分は、前と同じです。',
  explanation:
    'fill はすべての場所に同じ行の配列を入れるので、座席表は 1 つの行を何度も並べたものになる。ある行の席に印を付けると、すべての行でその席に印が付く。旧コードのループは、行ごとに新しい配列を作っていた。',
  incident: 'プレミア上映が 8 枚で完売、観客 8 人で上映',
  refusals: {
    'Pass exactly three arguments: rows, seatsPerRow, taken.':
      '引数は rows、seatsPerRow、taken の 3 個だけにすること。',
    'rows must be a whole number from 1 to 6.': 'rows は 1 以上 6 以下の整数にすること。',
    'seatsPerRow must be a whole number from 1 to 8.':
      'seatsPerRow は 1 以上 8 以下の整数にすること。',
    'taken must be a list of [row, seat] pairs.': 'taken は [row, seat] のペアのリストにすること。',
    'taken can hold at most 10 pairs.': 'taken に入れられるペアは 10 個まで。',
    'Each taken seat must be a [row, seat] pair.':
      '埋まっている席はどれも [row, seat] のペアにすること。',
    'Each row must be a whole number from 0 to rows - 1.':
      '行の番号はどれも 0 以上 rows - 1 以下の整数にすること。',
    'Each seat must be a whole number from 0 to seatsPerRow - 1.':
      '座席の番号はどれも 0 以上 seatsPerRow - 1 以下の整数にすること。',
  },
} satisfies PuzzleTexts;
