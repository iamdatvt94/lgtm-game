import type { PuzzleTexts } from '../types';

export default {
  title: '二重予約のチェックを短くする',
  spec: `キャンプ場の同じ区画への 2 件の予約が重なるかどうかを、true か false で返す。

- 予約は、日の番号のペア [arrival, departure]。日は 1 以上 365 以下の整数で、到着日 arrival は出発日 departure より前。
- 予約が区画を使うのは、到着日から出発日の前日まで。出発日は含まない。
- 両方の予約が区画を使う日が 1 日でもあれば、2 件の予約は重なる。
- 隣り合うだけの予約は重ならない。ある客が出発する日に、別の客が到着してもよい。`,
  message:
    '2 件の予約がぶつかるのは、どちらの到着も相手の出発より前のときです。ルールはこれで全部なので、場合分けの一覧は片付けました。',
  explanation:
    '2 件の予約が同じ日を使うのは、どちらの到着も相手の出発より前のときだけで、そのときは必ず重なる。片方がもう片方の中にすっぽり入る予約は、両方の比較を満たす。隣り合うだけの予約は、< が等しい場合を含まないので、片方の比較で外れる。どの予約も到着は出発より前なので、ほかの場合はない。',
  refusals: {
    'Pass exactly two arguments: a, b.': '引数は a、b の 2 個だけにすること。',
    'Each booking must be an [arrival, departure] pair.':
      '予約はどれも [arrival, departure] のペアにすること。',
    'arrival and departure must be whole numbers from 1 to 365.':
      'arrival と departure は 1 以上 365 以下の整数にすること。',
    'Each booking must arrive before it departs.': 'どの予約も、到着は出発より前にすること。',
  },
} satisfies PuzzleTexts;
