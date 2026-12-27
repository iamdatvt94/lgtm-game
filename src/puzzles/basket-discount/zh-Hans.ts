import type { PuzzleTexts } from '../types';

export default {
  title: '抽出 discountOn，方便小票复用',
  spec: `返回顾客买下整个购物篮要付的金额，单位为整数美分。

- 折扣是所有价格之和的百分之 percentOff，舍入到最近的整数美分。正好多出半美分时向上取。
- 结果是所有价格之和减去这个折扣。
- prices 含 0 到 20 个整数，单位为美分，每个从 1 到 100000。percentOff 是 0 到 100 的整数。`,
  message:
    '把折扣抽成了单独的函数，这样小票页面就能在每件商品旁边显示它。公式是照抄的，一个字符都没动。',
  explanation:
    '需求是对总和舍入一次。新代码对每件商品各舍入一次，误差就累积起来了。两件各 5 美分的商品减 10%，折扣本该是 1 美分，但每件的半美分都向上取，顾客就省了 2 美分。',
  incident: '半价促销让 1 美分的螺丝变成免费，顾客开着卡车来了',
  refusals: {
    'Pass exactly two arguments: prices, percentOff.': '必须正好传 2 个参数：prices、percentOff。',
    'prices must be a list of numbers.': 'prices 必须是数字数组。',
    'prices can hold at most 20 numbers.': 'prices 最多包含 20 个数字。',
    'Each price must be a whole number from 1 to 100000.': '每个价格必须是 1 到 100000 的整数。',
    'percentOff must be a whole number from 0 to 100.': 'percentOff 必须是 0 到 100 的整数。',
  },
} satisfies PuzzleTexts;
