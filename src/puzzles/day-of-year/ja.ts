import type { PuzzleTexts } from '../types';

export default {
  title: 'dayOfYear をループではなく表で求める',
  spec: `指定された日付が 1 年の何日目かを返す。工場がすべての箱に印字する番号だ。1 月 1 日は 1、12 月 31 日は 365 か 366 になる。

- year は 2000 以上 2199 以下の整数。month は 1 以上 12 以下の整数。
- day は 1 以上、その月の日数以下の整数。
- 4 月、6 月、9 月、11 月は 30 日ある。2 月は、うるう年なら 29 日、それ以外の年は 28 日ある。残りの月は 31 日ある。
- 4 で割り切れる年はうるう年。ただし、100 で割り切れる年は、400 でも割り切れる場合だけうるう年になる。`,
  message:
    '梱包ラインは箱ごとにこれを呼び、そのたびにカレンダーを 1 か月ずつたどっていました。カレンダーはそうそう変わらないので、一度だけ書き出しておきました。',
  explanation:
    '100 で割り切れる年は、400 でも割り切れる場合だけうるう年になる。旧コードはそれを知っていた。新コードは 4 で割り切れるかどうかしか見ないので、2100 年に、存在しない 2 月 29 日を足してしまう。2100 年 3 月 1 日から 12 月 31 日までの日付は、どれも 1 日分大きくなる。',
  incident: '工場が「2100 年は 366 日ある」と主張、違う日のヨーグルトを回収',
  refusals: {
    'Pass exactly three arguments: year, month, day.':
      '引数は year、month、day の 3 個だけにすること。',
    'year must be a whole number from 2000 to 2199.':
      'year は 2000 以上 2199 以下の整数にすること。',
    'month must be a whole number from 1 to 12.': 'month は 1 以上 12 以下の整数にすること。',
    'day must be a whole number from # to # in that month.':
      'その月の day は # 以上 # 以下の整数にすること。',
  },
} satisfies PuzzleTexts;
