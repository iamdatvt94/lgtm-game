import type { PuzzleTexts } from '../types';

export default {
  title: '開いている枠を数えてメンテナンス枠をまとめる',
  spec: `メンテナンス枠をまとめ、同じ時間を覆う最も短いリストにする。

- 各枠は [start, end] のペアで、どちらも 0 以上 1440 以下の整数で、単位は分。start は end より前。
- 重なる枠は 1 つの枠にまとめる。ある枠の end と別の枠の start が等しく、接しているだけの場合も、1 つの枠にまとめる。
- 結果は start の昇順。入力は 0〜20 個の枠で、順番は決まっておらず、同じ枠が重複していてもよい。入力を変更してはならない。`,
  message:
    '1 日を順にたどり、開いている枠の数を数えます。数が 0 になったら、まとめた枠が 1 つ完成です。次はステータスページがこの数を欲しがっているので、2 度目の書き直しを省けます。',
  explanation:
    '危ないのは、ある枠が終わると同時に別の枠が始まる瞬間。並べ替えでは、同じ分なら開始（+1）が終了（-1）より前に来る。だからそこで数が 0 になることはなく、枠はつながったままになる。中に入った枠や重複した枠は、数を増やすだけだ。',
  refusals: {
    'Pass exactly one argument: windows.': '引数は windows の 1 個だけにすること。',
    'windows must be a list of [start, end] pairs.':
      'windows は [start, end] のペアのリストにすること。',
    'windows can hold at most 20 pairs.': 'windows に入れられるペアは 20 個まで。',
    'Each window must be a [start, end] pair.': '枠はどれも [start, end] のペアにすること。',
    'start and end must be whole numbers from 0 to 1440.':
      'start と end は 0 以上 1440 以下の整数にすること。',
    'Each window must start before it ends.': 'どの枠も、開始は終了より前にすること。',
  },
} satisfies PuzzleTexts;
