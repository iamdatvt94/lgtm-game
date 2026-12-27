import type { PuzzleTexts } from '../types';

export default {
  title: '简化 isPaidInFull',
  spec: `判断一张账单是否已经付清。付款总额大于或等于 amountDue 时返回 true，否则返回 false。

- 每个金额都是整数美分，但以美元为单位书写，最多两位小数，例如 12.5 或 30.25。
- payments 含 0 到 10 个金额，每个从 1 到 500 美元。
- amountDue 从 1 到 5000 美元。
- 没有任何付款时，账单未付清。`,
  message: '把循环换成了 reduce。比较的两边都乘了 100，所以我把它约掉了，就像约分一样。',
  explanation:
    '大多数带小数的金额没有精确的二进制表示，直接相加会留下极小的误差。1.2 + 2.4 得到 3.5999999999999996，小于 3.6，于是一分不差付清的账单被当成没付清。旧代码先把每个金额舍入成整数美分，而整数相加是精确的。',
  incident: '已全额付款的客户因 $0.0000000000000004 被移交催收',
  refusals: {
    'Pass exactly two arguments: payments, amountDue.':
      '必须正好传 2 个参数：payments、amountDue。',
    'payments must be a list of numbers.': 'payments 必须是数字数组。',
    'payments can hold at most 10 amounts.': 'payments 最多包含 10 个金额。',
    'Each payment must be from 1 to 500 dollars, with at most two decimals.':
      '每笔付款必须从 1 到 500 美元，最多两位小数。',
    'amountDue must be from 1 to 5000 dollars, with at most two decimals.':
      'amountDue 必须从 1 到 5000 美元，最多两位小数。',
  },
} satisfies PuzzleTexts;
