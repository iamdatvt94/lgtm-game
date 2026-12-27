import type { PuzzleTexts } from '../types';

export default {
  title: '不用查找表来装箱',
  spec: `要正好装下给定数量的物品，最少需要几个箱子？返回这个数。

- 每个箱子都必须装满。每种尺寸可以用任意多次。
- 如果装满的箱子怎么组合都凑不出正好这个数量，结果是 -1。
- items 是 1 到 60 的整数。sizes 含 1 到 5 个互不相同的整数，每个从 1 到 60，顺序不限，且不得被修改。`,
  message:
    '旧版本给所有更小的订单都填了一张表，连没人下过的也填。这个版本先装最大的箱子，装不下就退回来重试。',
  explanation:
    '它返回的是第一个凑得上的组合，不是箱子最少的。6 件物品，它先用一个装 4 件的箱子，再用两个装 1 件的，一共 3 个箱子。其实两个装 3 件的就够了。',
  incident: '2 个箱子就能装下的订单送来了 30 箱，其中 29 箱各装一只袜子',
  refusals: {
    'Pass exactly two arguments: items, sizes.': '必须正好传 2 个参数：items、sizes。',
    'items must be a whole number from 1 to 60.': 'items 必须是 1 到 60 的整数。',
    'sizes must be a list of 1 to 5 numbers.': 'sizes 必须是包含 1 到 5 个数字的数组。',
    'Each size must be a whole number from 1 to 60.': '每种尺寸必须是 1 到 60 的整数。',
    'sizes must all be different.': 'sizes 中的数字必须互不相同。',
  },
  words: {
    item: '件物品',
    items: '件物品',
    'box sizes': '箱子尺寸',
    '# box': '# 箱',
    '# boxes': '# 箱',
    'No exact fit (-1)': '凑不出来（-1）',
  },
} satisfies PuzzleTexts;
