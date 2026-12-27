import type { PuzzleTexts } from '../types';

export default {
  title: 'isPaidInFull を簡潔にする',
  spec: `請求書が支払い済みかどうかを返す。payments の合計が amountDue 以上なら true、そうでなければ false。

- どの金額も 1 セント単位で、12.5 や 30.25 のように、小数点以下 2 桁までのドルで書く。
- payments は 0〜10 個の金額で、それぞれ 1 ドル以上 500 ドル以下。
- amountDue は 1 ドル以上 5000 ドル以下。
- 支払いが 1 件もなければ、支払い済みではない。`,
  message:
    'ループを reduce に置き換えました。比較の両辺に 100 が掛かっていたので、分数の約分と同じ要領で消しておきました。',
  explanation:
    '小数のある金額の多くは、2 進数で正確に表せない。そのまま足すと、ごく小さな誤差が残る。1.2 + 2.4 は 3.5999999999999996 で、3.6 より小さい。だから 1 セントも欠けずに払った請求書が、未払いと見なされる。旧コードは先に各金額を整数のセントに丸めていた。整数の足し算なら誤差は出ない。',
  incident: '全額支払った顧客が債権回収へ、不足額は $0.0000000000000004',
  refusals: {
    'Pass exactly two arguments: payments, amountDue.':
      '引数は payments、amountDue の 2 個だけにすること。',
    'payments must be a list of numbers.': 'payments は数のリストにすること。',
    'payments can hold at most 10 amounts.': 'payments に入れられる金額は 10 個まで。',
    'Each payment must be from 1 to 500 dollars, with at most two decimals.':
      '支払額はどれも 1 ドル以上 500 ドル以下、小数点以下 2 桁までにすること。',
    'amountDue must be from 1 to 5000 dollars, with at most two decimals.':
      'amountDue は 1 ドル以上 5000 ドル以下、小数点以下 2 桁までにすること。',
  },
} satisfies PuzzleTexts;
