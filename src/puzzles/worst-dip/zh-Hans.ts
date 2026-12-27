import type { PuzzleTexts } from '../types';

export default {
  title: '一趟找出最大跌幅',
  spec: `返回账户余额的最大跌幅：即任取两天，“较早的余额 - 较晚的余额”的最大值。这两天不必相邻。

- balances 每天一个整数，最早的在前，每个从 -1000000 到 1000000。
- 如果余额从未下跌，或者不足两天，结果是 0。
- 数组含 0 到 50 天。`,
  message: '两层嵌套循环变成了一层。它倒着读历史，财务团队也是这么读的。',
  explanation:
    '倒着走时，lowest 是从当天起到最后一天的最低余额，和当天相减，差最大的就是它。把当天也算进去，只会多出一个为 0 的差，绝不会超过 worst 的初始值。',
  refusals: {
    'Pass exactly one argument: balances.': '必须正好传 1 个参数：balances。',
    'balances must be a list of numbers.': 'balances 必须是数字数组。',
    'balances can hold at most 50 numbers.': 'balances 最多包含 50 个数字。',
    'Each balance must be a whole number from -1000000 to 1000000.':
      '每个余额必须是 -1000000 到 1000000 的整数。',
  },
} satisfies PuzzleTexts;
