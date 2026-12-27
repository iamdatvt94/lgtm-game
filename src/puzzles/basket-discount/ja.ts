import type { PuzzleTexts } from '../types';

export default {
  title: 'discountOn を切り出してレシートでも使えるようにする',
  spec: `買い物かごの商品に客が支払う額を、セント単位の整数で返す。

- 割引額は、全商品の価格の合計の percentOff パーセントを、1 セント単位に四捨五入した額。ちょうど半セントの端数は切り上げる。
- 結果は、全商品の価格の合計からこの割引額を引いた額。
- prices は 0〜20 個の整数で、単位はセント、それぞれ 1 以上 100000 以下。percentOff は 0 以上 100 以下の整数。`,
  message:
    '割引の計算を独立した関数に移しました。これでレシートの画面でも、商品ごとの割引額を表示できます。計算式は一字一句そのままコピーしています。',
  explanation:
    '仕様では、四捨五入は合計に対して 1 回だけ。新コードは商品ごとに四捨五入するので、端数の誤差が積み重なる。5 セントの商品が 2 個で 10% 引きなら、割引は 1 セントのはずだ。ところが商品ごとに半セントが切り上げられ、割引は 2 セントになる。',
  incident: '半額セールで 1 セントのネジが無料に、客がトラックで来店',
  refusals: {
    'Pass exactly two arguments: prices, percentOff.':
      '引数は prices、percentOff の 2 個だけにすること。',
    'prices must be a list of numbers.': 'prices は数のリストにすること。',
    'prices can hold at most 20 numbers.': 'prices に入れられる数は 20 個まで。',
    'Each price must be a whole number from 1 to 100000.':
      '価格はどれも 1 以上 100000 以下の整数にすること。',
    'percentOff must be a whole number from 0 to 100.':
      'percentOff は 0 以上 100 以下の整数にすること。',
  },
} satisfies PuzzleTexts;
