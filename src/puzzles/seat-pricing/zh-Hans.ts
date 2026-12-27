import type { PuzzleTexts } from '../types';

export default {
  title: '把席位价格搬进一张表',
  spec: `返回一个团队的月费，单位为整数美分。每个席位的价格取决于它在团队中排第几：

- 第 1 到第 10 个席位，每个 1200；
- 第 11 到第 50 个席位，每个 1000；
- 第 51 个及以后的席位，每个 800。

月费是团队所有席位的价格之和。seats 是 0 到 500 的整数。`,
  message:
    '三个价格档原来藏在四行 Math.min 和 Math.max 里。现在是一张销售团队也看得懂的表，加第四档只改一行。',
  explanation:
    '需求按每个席位自己的位置定价，所以不管团队多大，前 10 个席位都是每个 1200。新代码按团队大小选出一个价格，对每个席位都收这个价。11 个席位的团队应付 13000，实际只付 11000，比 10 个席位的团队还少。',
  incident: '客户发现加上第 11 个席位，账单反而更低，于是照此招人',
  refusals: {
    'Pass exactly one argument: seats.': '必须正好传 1 个参数：seats。',
    'seats must be a whole number from 0 to 500.': 'seats 必须是 0 到 500 的整数。',
  },
} satisfies PuzzleTexts;
