import type { PuzzleTexts } from '../types';

export default {
  title: '只比较一次，查完所有权限',
  spec: `判断用户能否执行一个操作。返回 true 或 false。

- 一共有八种权限，值分别是 1、2、4、8、16、32、64 和 128。
- 一组权限存成各个值的和，每个值最多计一次。所以 0 是空集，5 是权限 1 和 4，255 是全部八种。
- have 是用户拥有的那组权限，need 是操作要求的那组权限。两者都是 0 到 255 的整数。
- 用户拥有 need 中的每一种权限时，结果是 true。用户拥有的其他权限没有影响。
- 如果 need 是 0，就什么都不要求，结果是 true。`,
  message: '八次检查变成了一次比较。循环没了，专门照顾“什么权限都不要求”的提前返回也跟着没了。',
  explanation:
    'have & need 正好留下操作要求、用户也拥有的权限，have 里其余的全部去掉。只有要求的权限一个不缺时，它才等于 need。need 是 0 时，两边都是 0，所以结果是 true，符合需求。',
  refusals: {
    'Pass exactly two arguments: have, need.': '必须正好传 2 个参数：have、need。',
    'have and need must be whole numbers from 0 to 255.': 'have 和 need 必须是 0 到 255 的整数。',
  },
} satisfies PuzzleTexts;
