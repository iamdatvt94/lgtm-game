import type { PuzzleTexts } from '../types';

export default {
  title: '割り算をせずに次の予約枠を見つける',
  spec: `指定された時刻か、それより後に始まる最初の予約枠の、開始時刻を返す。時刻は、午前 0 時から数えた分で表す。

- slot は枠の長さで、単位は分。枠は 0 と、slot のすべての倍数で始まる。つまり 0、slot、2 * slot と続く。
- minute が枠の開始時刻なら、結果は minute そのもの。
- minute は 0 以上 1439 以下の整数。slot は 1 以上 240 以下の整数。
- 枠は 1 日の終わりを過ぎても続くので、結果が 1440 以上になることもある。`,
  message:
    '割った分をまた掛けて元に戻すのが、ずっと引っかかっていました。この版は、次の枠までの残りを求めて、それを足します。整数を入れれば、整数が出ます。',
  explanation:
    'minute % slot は、直前の枠が始まってからの時間。slot からそれを引くと、次の枠までの待ち時間になる。minute がちょうど枠の開始時刻なら、待ち時間は 1 枠分になり、2 つ目の % slot がそれを 0 にする。どちらの数も負でない整数なので、余りが負になることはない。',
  refusals: {
    'Pass exactly two arguments: minute, slot.': '引数は minute、slot の 2 個だけにすること。',
    'minute must be a whole number from 0 to 1439.': 'minute は 0 以上 1439 以下の整数にすること。',
    'slot must be a whole number from 1 to 240.': 'slot は 1 以上 240 以下の整数にすること。',
  },
} satisfies PuzzleTexts;
