import type { PuzzleTexts } from '../types';

export default {
  title: '用线性时间统计仓库货位',
  spec: `返回一组扫描记录中出现了多少个不同的仓库货位。

- 每条记录是二元组 [aisle, shelf]，即通道和货架。通道编号从 1 到 40。每条通道的货架编号都是从 1 到 120。
- 只有 aisle 和 shelf 都相等，两条记录才是同一个货位。
- 数组含 0 到 50 条记录，顺序不限。同一个货位可以被扫描多次。`,
  message: '旧代码拿每条记录和其他所有记录都比一遍，我觉得这是在针对我。用 Set，一趟就够。',
  explanation:
    '通道号乘以 100，只够容纳到 100 为止的货架号，但货架号最大是 120。通道 1 货架 101 和通道 2 货架 1 都变成 201，只算了一次。',
  incident: '仓库弄丢 800 个货架，坚称它们“逻辑上相邻”',
  refusals: {
    'Pass exactly one argument: scans.': '必须正好传 1 个参数：scans。',
    'scans must be a list of [aisle, shelf] pairs.':
      'scans 必须是由二元组 [aisle, shelf] 组成的数组。',
    'scans can hold at most 50 pairs.': 'scans 最多包含 50 个二元组。',
    'Each scan must be an [aisle, shelf] pair.': '每条记录必须是二元组 [aisle, shelf]。',
    'Each aisle must be a whole number from 1 to 40.': '每个 aisle 必须是 1 到 40 的整数。',
    'Each shelf must be a whole number from 1 to 120.': '每个 shelf 必须是 1 到 120 的整数。',
  },
} satisfies PuzzleTexts;
