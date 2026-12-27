import type { PuzzleTexts } from '../types';

export default {
  title: '最も大きな落ち込みを 1 回の走査で見つける',
  spec: `口座残高の、最も大きな下落幅を返す。2 つの日のすべての組み合わせで（早い日の残高 - 遅い日の残高）を計算したときの、最も大きい値。2 つの日は、隣り合っていなくてもよい。

- balances は 1 日につき整数を 1 つ持ち、古い順に並ぶ。それぞれ -1000000 以上 1000000 以下。
- 残高が一度も下がらない場合と、2 日分に満たない場合は、結果は 0。
- リストは 0〜50 日分。`,
  message:
    '二重ループが 1 つのループになりました。履歴は後ろから前へ読みます。財務チームの読み方も同じです。',
  explanation:
    '後ろから進むと、lowest はその日以降で最も小さい残高になる。その日と組む相手として、これより良いものはない。その日自身も含まれるが、差が 0 の組が増えるだけで、worst の初期値の 0 を超えることはない。',
  refusals: {
    'Pass exactly one argument: balances.': '引数は balances の 1 個だけにすること。',
    'balances must be a list of numbers.': 'balances は数のリストにすること。',
    'balances can hold at most 50 numbers.': 'balances に入れられる数は 50 個まで。',
    'Each balance must be a whole number from -1000000 to 1000000.':
      '残高はどれも -1000000 以上 1000000 以下の整数にすること。',
  },
} satisfies PuzzleTexts;
