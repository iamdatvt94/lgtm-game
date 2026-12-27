import type { PuzzleTexts } from '../types';

export default {
  title: '全部のペアを比べずに最も近い発車時刻を見つける',
  spec: `1 つのバス停から出るバスのうち、どれか 2 本の発車間隔として最も小さい値を、分単位で返す。

- departures は 2〜20 個の整数で、それぞれ 0 以上 1439 以下。各バスが発車する時刻を、午前 0 時から数えた分で表す。順番は決まっていない。
- 2 本の発車間隔は、遅いほうの時刻から早いほうの時刻を引いた値なので、負にはならない。同じ分に出る 2 本の間隔は 0。
- 関数は departures を変更してはならない。`,
  message:
    'すべてのバスをほかのすべてのバスと比べていたら、時刻表だって遅れます。発車の順に並べれば、最も近い 2 本は必ず隣どうしになるので、隣を順に 1 回見ていけば足ります。',
  explanation:
    '比較関数を渡さないと、sort() は数を文字列として並べる。10 が 9 より前に来て、数の順にならない。すると隣どうしの引き算の向きが逆になり、最も小さい間隔が負の値になる。sort((a, b) => a - b) が必要だった。',
  incident: 'バスの時刻表に「間隔 -1 分」、乗客には到着前の乗車を推奨',
  refusals: {
    'Pass exactly one argument: departures.': '引数は departures の 1 個だけにすること。',
    'departures must be a list of numbers.': 'departures は数のリストにすること。',
    'departures must hold 2 to 20 numbers.': 'departures に入れる数は 2〜20 個にすること。',
    'Each departure must be a whole number from 0 to 1439.':
      '発車時刻はどれも 0 以上 1439 以下の整数にすること。',
  },
} satisfies PuzzleTexts;
