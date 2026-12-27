import type { PuzzleTexts } from '../types';

export default {
  title: '予約ジョブの 12 時間制の変換を短くする',
  spec: `予約ジョブの開始時刻を、12 時間制から、午前 0 時から数えた分に変換する。結果は 0 以上 1439 以下。

- hour は 1 以上 12 以下の整数。minute は 0 以上 59 以下の整数。period は "AM" か "PM" で、大文字。
- 1 日の前半の AM は、深夜 0 時に始まる。深夜 0 時は 12:00 AM と書く。AM は 12:00 AM から 12:59 AM まで進み、続いて 1:00 AM から 11:59 AM まで進む。
- 後半の PM は、正午に始まる。正午は 12:00 PM と書く。PM は 12:00 PM から 12:59 PM まで進み、続いて 1:00 PM から 11:59 PM まで進む。`,
  message:
    'たった 2 文字を読むのに、分岐が 4 つもありました。12 時間を足す必要があるのは午後だけなので、コードが確かめるのもそこだけにしました。',
  explanation:
    '新コードは 12 PM をそのままにする。それは正しい。だが、12 AM までそのままにしてしまう。深夜 0 時台は 12 と書くので、0 時に直す必要がある。その結果、12:30 AM に予約したジョブが、昼の 12:30 に始まる。',
  incident: '夜間バックアップが正午に開始、昼のピークを道連れにダウン',
  refusals: {
    'Pass exactly three arguments: hour, minute, period.':
      '引数は hour、minute、period の 3 個だけにすること。',
    'hour must be a whole number from 1 to 12.': 'hour は 1 以上 12 以下の整数にすること。',
    'minute must be a whole number from 0 to 59.': 'minute は 0 以上 59 以下の整数にすること。',
    'period must be "AM" or "PM", in capital letters.':
      'period は "AM" か "PM" にすること。大文字で書く。',
  },
} satisfies PuzzleTexts;
