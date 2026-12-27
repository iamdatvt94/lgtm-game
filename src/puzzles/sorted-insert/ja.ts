import type { PuzzleTexts } from '../types';

export default {
  title: 'リストを半分に絞りながら挿入位置を見つける',
  spec: `昇順に保たれたリストで、センサーの新しい値がどこに入るかを求める。

- readings は 0〜20 個の整数で、それぞれ 0 以上 1000 以下、昇順に並ぶ。同じ値があってもよい。
- value は 0 以上 1000 以下の整数。
- readings の中で、value 以上である最初の値のインデックスを返す。そのような値がなければ、リストの長さを返す。
- したがって、そのインデックスに value を挿入しても、リストは昇順のまま。value と等しい値がすでにリストにあれば、value はそれらの前に入る。
- 関数は readings を変更してはならない。`,
  message:
    '以前は毎回、リストの先頭から調べていました。今は 1 回ごとに範囲が半分になるので、リストが満杯でも、見るのは多くて 5 回です。hi が末尾の 1 つ先から始まるのは、わざとです。',
  explanation:
    '答えは常に lo 以上 hi 以下にある。hi がリストの長さから始まるのは、すべての値が value より小さければ、その長さが答えになるからだ。mid は必ず hi より小さいので、末尾より先を読むことはない。hi = mid は答えかもしれない値を残し、lo = mid + 1 は答えになり得ない値を捨てる。だから lo が hi に追いついたとき、どちらも value 以上の最初の値を指している。',
  refusals: {
    'Pass exactly two arguments: readings, value.':
      '引数は readings、value の 2 個だけにすること。',
    'readings must be a list of numbers.': 'readings は数のリストにすること。',
    'readings can hold at most 20 numbers.': 'readings に入れられる数は 20 個まで。',
    'Each reading must be a whole number from 0 to 1000.':
      '値はどれも 0 以上 1000 以下の整数にすること。',
    'readings must be in ascending order.': 'readings は昇順に並べること。',
    'value must be a whole number from 0 to 1000.': 'value は 0 以上 1000 以下の整数にすること。',
  },
} satisfies PuzzleTexts;
