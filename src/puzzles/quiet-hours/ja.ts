import type { PuzzleTexts } from '../types';

export default {
  title: 'isQuiet から特別扱いをなくす',
  spec: `指定された時に通知がミュートされるかどうかを返す。時は 0 以上 23 以下の整数で表す。

- おやすみ時間は start に始まり、end まで続く。start の時は含み、end の時は含まない。
- end が start より小さければ、おやすみ時間は深夜 0 時をまたぎ、翌日に終わる。
- start と end が等しければ、おやすみ時間はない。`,
  message:
    '1 日は円なので、円として扱いました。0 時をまたぐ場合も等しい場合も、もともと特別ではなかったので、消えました。',
  explanation:
    'どちらの辺も、start から時計回りに進んだ距離で、24 を足すのは負にしないため。end より手前にある時だけが、おやすみ時間になる。start と end が等しければ長さは 0 になり、0 より小さい距離はないので、どの時もミュートされない。',
  refusals: {
    'Pass exactly three arguments: hour, start, end.':
      '引数は hour、start、end の 3 個だけにすること。',
    'hour, start and end must be whole numbers from 0 to 23.':
      'hour、start、end は 0 以上 23 以下の整数にすること。',
  },
} satisfies PuzzleTexts;
