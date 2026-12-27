import type { PuzzleTexts } from '../types';

export default {
  title: '不用余数变量来分摊账单',
  spec: `把一张账单分摊给同桌的人。返回一个数组，按座位顺序列出每个人付多少，单位为整数美分。

- 每个人付 total 除以 people、向下取整后的金额。
- 剩下的几美分从第一个人开始，每人多付一美分，直到分完。
- total 是 0 到 100000 的整数，单位为美分。people 是 1 到 20 的整数。`,
  message:
    '现在每一份都单独计算，不用再让余数和循环保持同步。分子每往后一个人就减一，那几美分零头要记的账，从来也就这么多。',
  explanation:
    '把 total 写成 share * people + left，其中 left 小于 people。第 i 个人（从 0 数起）付 share，再加上 (left + people - 1 - i) 除以 people、向下取整的值。i 小于 left 时，加上的部分是 1，否则是 0，所以前 left 个人多付一美分，和以前完全一样，一美分也不会丢。',
  refusals: {
    'Pass exactly two arguments: total, people.': '必须正好传 2 个参数：total、people。',
    'total must be a whole number from 0 to 100000.': 'total 必须是 0 到 100000 的整数。',
    'people must be a whole number from 1 to 20.': 'people 必须是 1 到 20 的整数。',
  },
} satisfies PuzzleTexts;
