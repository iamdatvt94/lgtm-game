import type { PuzzleTexts } from '../types';

export default {
  title: '生成座位图，不用嵌套循环',
  spec: `为一场放映生成座位图。返回由各排组成的数组。每一排也是数组，每个座位对应一个数字：1 表示已占，0 表示空闲。

- rows 是排数，是 1 到 6 的整数。seatsPerRow 是每一排的座位数，是 1 到 8 的整数。
- taken 含 0 到 10 个二元组 [row, seat]。排和座位都从 0 开始编号，所以 row 从 0 到 rows - 1，seat 从 0 到 seatsPerRow - 1。
- 同一个座位可以列出不止一次，照样只是已占。
- 没有列出的座位都是空闲的。不得修改 taken。`,
  message:
    '两层嵌套循环，七行代码，就为了写一片零。fill 一行就搞定。标记已占座位的部分和以前一样。',
  explanation:
    'fill 把同一个行数组放进每个位置，所以整张图其实是同一排列了好几遍。在一排里标记一个座位，每一排的这个座位都会被标上。旧的循环为每一排新建一个数组。',
  incident: '首映卖出 8 张票就显示售罄，最后只放给 8 个人看',
  refusals: {
    'Pass exactly three arguments: rows, seatsPerRow, taken.':
      '必须正好传 3 个参数：rows、seatsPerRow、taken。',
    'rows must be a whole number from 1 to 6.': 'rows 必须是 1 到 6 的整数。',
    'seatsPerRow must be a whole number from 1 to 8.': 'seatsPerRow 必须是 1 到 8 的整数。',
    'taken must be a list of [row, seat] pairs.': 'taken 必须是由二元组 [row, seat] 组成的数组。',
    'taken can hold at most 10 pairs.': 'taken 最多包含 10 个二元组。',
    'Each taken seat must be a [row, seat] pair.': '每个已占座位必须是二元组 [row, seat]。',
    'Each row must be a whole number from 0 to rows - 1.': '每个 row 必须是 0 到 rows - 1 的整数。',
    'Each seat must be a whole number from 0 to seatsPerRow - 1.':
      '每个 seat 必须是 0 到 seatsPerRow - 1 的整数。',
  },
} satisfies PuzzleTexts;
