import type { PuzzleTexts } from '../types';

export default {
  title: '给 shippingFee 里的魔法数字起名',
  spec: `返回一张订单的运费。所有金额都是整数美分。

- override 是客服团队设定的运费，从 0 到 10000；如果他们没有设定，就是 null。一旦设定，它就是运费，不管 subtotal 是多少。
- 否则，subtotal 大于或等于 5000 时免运费，低于这个数时收 599。

subtotal 从 0 到 1000000。`,
  message: '给魔法数字起了名字，删掉了两个 if。三个分支走进来，一行代码走出去。',
  explanation:
    'override 为 0 的意思是“这单包邮”，但 || 把 0 当成没有设定 override，所以小额订单被收了标准运费。旧代码只跳过 null，?? 也正是这么做的。',
  incident: '说好包邮的客户又被收了 $5.99，这次是道歉信的运费',
  refusals: {
    'Pass exactly two arguments: subtotal, override.': '必须正好传 2 个参数：subtotal、override。',
    'subtotal must be a whole number from 0 to 1000000.': 'subtotal 必须是 0 到 1000000 的整数。',
    'override must be null or a whole number from 0 to 10000.':
      'override 必须是 null 或 0 到 10000 的整数。',
  },
} satisfies PuzzleTexts;
