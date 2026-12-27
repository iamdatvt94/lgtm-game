import type { PuzzleTexts } from '../types';

export default {
  title: 'ランキングのページ：ループの代わりに slice 1 つ',
  spec: `ランキングの 1 ページ分を返す。ランキングは、スコアを高い順に並べてページに区切ったもの。

- scores は 0〜30 個の整数で、それぞれ 0 以上 9999 以下、順番は決まっていない。同じスコアがあってもよく、それぞれが 1 行を使う。
- pageSize は 1 ページの行数で、1 以上 10 以下。page はページ番号で、1 以上 10 以下。ページ 1 は最も高いスコアから始まる。
- 最後のページは、行数が pageSize より少ないことがある。最後のページより後のページは、空のリストになる。
- 結果は新しいリスト。関数は scores を変更してはならない。`,
  message:
    '1 行ずつコピーしていたループが、slice 1 つになりました。ページが末尾をはみ出しても slice は気にしないので、Math.min も不要です。9 行が 2 行になりました。今は 2 行目を何とかしようとしています。',
  explanation:
    '返ってくるページはいつも正しい。だが sort() は元のリストをその場で並べ替えるので、呼び出し元が渡した scores の順番が変わる。仕様では、scores を変更してはならない。旧コードはコピーを並べ替えていた。slice がコピーするのはページの分だけで、そのときにはもう元のリストが並べ替えられている。',
  incident: 'ランキングがスコアだけ並べ替えて名前は放置、最初に登録したプレイヤーが王者に',
  refusals: {
    'Pass exactly three arguments: scores, page, pageSize.':
      '引数は scores、page、pageSize の 3 個だけにすること。',
    'scores must be a list of numbers.': 'scores は数のリストにすること。',
    'scores can hold at most 30 numbers.': 'scores に入れられる数は 30 個まで。',
    'Each score must be a whole number from 0 to 9999.':
      'スコアはどれも 0 以上 9999 以下の整数にすること。',
    'page must be a whole number from 1 to 10.': 'page は 1 以上 10 以下の整数にすること。',
    'pageSize must be a whole number from 1 to 10.': 'pageSize は 1 以上 10 以下の整数にすること。',
  },
} satisfies PuzzleTexts;
