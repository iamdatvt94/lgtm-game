import type { PuzzleTexts } from '../types';

export default {
  title: '倉庫の保管場所を線形時間で数える',
  spec: `スキャンのリストに、異なる保管場所がいくつ出てくるかを返す。

- 各スキャンは [aisle, shelf] のペア。aisle は通路の番号で、1〜40。どの通路にも棚があり、棚の番号 shelf は 1〜120。
- 2 件のスキャンが同じ保管場所になるのは、aisle と shelf が両方とも等しいときだけ。
- リストのスキャンは 0〜50 件で、順番は決まっていない。同じ保管場所が何度スキャンされていてもよい。`,
  message:
    '旧コードは、すべてのスキャンをほかのすべてのスキャンと比べていました。個人的に許せませんでした。Set なら 1 回の走査で済みます。',
  explanation:
    '通路の番号に 100 を掛けると、棚は 100 番までしか入らない。だが、棚は 120 番まである。通路 1 の棚 101 と通路 2 の棚 1 はどちらも 201 になり、まとめて 1 か所と数えられる。',
  incident: '倉庫が棚 800 台を見失う、「論理的には隣接している」と主張',
  refusals: {
    'Pass exactly one argument: scans.': '引数は scans の 1 個だけにすること。',
    'scans must be a list of [aisle, shelf] pairs.':
      'scans は [aisle, shelf] のペアのリストにすること。',
    'scans can hold at most 50 pairs.': 'scans に入れられるペアは 50 個まで。',
    'Each scan must be an [aisle, shelf] pair.':
      'スキャンはどれも [aisle, shelf] のペアにすること。',
    'Each aisle must be a whole number from 1 to 40.':
      '通路の番号はどれも 1 以上 40 以下の整数にすること。',
    'Each shelf must be a whole number from 1 to 120.':
      '棚の番号はどれも 1 以上 120 以下の整数にすること。',
  },
} satisfies PuzzleTexts;
