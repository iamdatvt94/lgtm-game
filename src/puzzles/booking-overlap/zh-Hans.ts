import type { PuzzleTexts } from '../types';

export default {
  title: '精简重复预订的检查',
  spec: `判断同一个露营位的两笔预订是否重叠。返回 true 或 false。

- 一笔预订是二元组 [arrival, departure]，两个值都是日期编号。日期编号是 1 到 365 的整数，arrival 早于 departure。
- 预订从到达那天起占用营位，一直到离开那天之前，不含离开那天。
- 只要有至少一天同时被两笔预订占用，就算重叠。
- 只是首尾相接不算重叠：一位客人可以在另一位离开的当天到达。`,
  message: '两笔预订冲突，就是双方都在对方离开之前到达。规则就这么一条，所以那一串情况可以删了。',
  explanation:
    '两笔预订至少有一天重合，当且仅当双方都在对方离开之前到达。一笔完全落在另一笔之内时，两个比较都成立。只是首尾相接时，有一个比较不成立，因为 < 是严格小于。每笔预订都是先到达后离开，所以没有别的情况。',
  refusals: {
    'Pass exactly two arguments: a, b.': '必须正好传 2 个参数：a、b。',
    'Each booking must be an [arrival, departure] pair.':
      '每笔预订必须是二元组 [arrival, departure]。',
    'arrival and departure must be whole numbers from 1 to 365.':
      'arrival 和 departure 必须是 1 到 365 的整数。',
    'Each booking must arrive before it departs.': '每笔预订的 arrival 必须早于 departure。',
  },
} satisfies PuzzleTexts;
