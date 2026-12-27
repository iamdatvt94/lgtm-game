import type { PuzzleTexts } from '../types';

export default {
  title: '排行榜分页：用一个 slice 代替循环',
  spec: `返回排行榜的一页。排行榜把分数从高到低排列，再切成一页一页。

- scores 含 0 到 30 个整数，每个从 0 到 9999，顺序不限。分数可以相同，每个分数各占一行。
- pageSize 是每页的行数，从 1 到 10。page 是页码，从 1 到 10。第 1 页从最高分开始。
- 最后一页可以不足 pageSize 行。最后一页之后的页是空数组。
- 结果是一个新数组。函数不得修改 scores。`,
  message:
    '原来一行一行复制的循环，现在就是一个 slice。页码超出末尾，slice 也不在乎，所以 Math.min 一起删了。九行变成两行，第二行我还在想办法。',
  explanation:
    '返回的那一页总是对的，但 sort() 是原地排序：调用者传进来的 scores 被它重新排了顺序，而需求规定不得修改 scores。旧代码排的是副本。slice 只复制那一页，而那时原数组已经重排过了。',
  incident: '排行榜只排了分数，没排名字，第一个注册的玩家成了冠军',
  refusals: {
    'Pass exactly three arguments: scores, page, pageSize.':
      '必须正好传 3 个参数：scores、page、pageSize。',
    'scores must be a list of numbers.': 'scores 必须是数字数组。',
    'scores can hold at most 30 numbers.': 'scores 最多包含 30 个数字。',
    'Each score must be a whole number from 0 to 9999.': '每个分数必须是 0 到 9999 的整数。',
    'page must be a whole number from 1 to 10.': 'page 必须是 1 到 10 的整数。',
    'pageSize must be a whole number from 1 to 10.': 'pageSize 必须是 1 到 10 的整数。',
  },
} satisfies PuzzleTexts;
