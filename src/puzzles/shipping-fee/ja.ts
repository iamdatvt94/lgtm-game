import type { PuzzleTexts } from '../types';

export default {
  title: 'shippingFee のマジックナンバーに名前を付ける',
  spec: `注文の送料を返す。金額はすべて、セント単位の整数。

- override は、サポートチームが設定した送料で、0 以上 10000 以下。設定していなければ null。設定されていれば、subtotal がいくらでも、override が送料になる。
- 設定されていなければ、送料は subtotal が 5000 以上なら無料、それより小さければ 599。

subtotal は 0 以上 1000000 以下。`,
  message:
    'マジックナンバーに名前を付け、if 文を 2 つ減らしました。3 本の分岐が入っていき、1 行になって出てきました。',
  explanation:
    'override が 0 なら「送料は無料で」という意味だ。ところが || は、0 を未設定と同じように扱う。だから、小口の注文に通常の送料がかかる。旧コードが未設定と見なすのは null だけだった。?? も同じように動く。',
  incident: '送料無料を約束された顧客に、おわびの品の送料 $5.99 を請求',
  refusals: {
    'Pass exactly two arguments: subtotal, override.':
      '引数は subtotal、override の 2 個だけにすること。',
    'subtotal must be a whole number from 0 to 1000000.':
      'subtotal は 0 以上 1000000 以下の整数にすること。',
    'override must be null or a whole number from 0 to 10000.':
      'override は null か、0 以上 10000 以下の整数にすること。',
  },
} satisfies PuzzleTexts;
