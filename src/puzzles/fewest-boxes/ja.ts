import type { PuzzleTexts } from '../types';

export default {
  title: '計算表を使わずに箱詰めする',
  spec: `指定された個数の商品がちょうど収まる、最も少ない箱の数を返す。

- どの箱も、完全にいっぱいでなければならない。同じサイズの箱は何個使ってもよい。
- いっぱいの箱をどう組み合わせてもちょうどその個数にならなければ、結果は -1。
- items は 1 以上 60 以下の整数。sizes は 1〜5 個の互いに異なる整数で、それぞれ 1 以上 60 以下、順番は決まっていない。sizes を変更してはならない。`,
  message:
    '旧版は、より小さい注文すべてについて表を埋めていました。誰も注文していない分までです。この版は大きい箱から順に詰め、商品が収まらなければ後戻りします。',
  explanation:
    '返しているのは最初に見つかった組み合わせで、箱が最も少ない組み合わせではない。商品が 6 個なら、まず 4 個入りの箱を使い、残りを 1 個入りの箱 2 つで埋めて、合計 3 箱になる。3 個入りなら 2 箱で済む。',
  incident: '2 箱に収まる注文が 30 箱で到着、うち 29 箱の中身は靴下が片方だけ',
  refusals: {
    'Pass exactly two arguments: items, sizes.': '引数は items、sizes の 2 個だけにすること。',
    'items must be a whole number from 1 to 60.': 'items は 1 以上 60 以下の整数にすること。',
    'sizes must be a list of 1 to 5 numbers.': 'sizes は 1〜5 個の数のリストにすること。',
    'Each size must be a whole number from 1 to 60.':
      '箱のサイズはどれも 1 以上 60 以下の整数にすること。',
    'sizes must all be different.': 'sizes の数は、すべて異なるものにすること。',
  },
  words: {
    item: '商品',
    items: '商品',
    'box sizes': '箱のサイズ',
    '# box': '# 箱',
    '# boxes': '# 箱',
    'No exact fit (-1)': 'ちょうど収まらない（-1）',
  },
} satisfies PuzzleTexts;
