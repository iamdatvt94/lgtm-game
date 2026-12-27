import type { PuzzleTexts } from '../types';

export default {
  title: '去掉 isQuiet 里的特殊情况',
  spec: `判断在给定的那个小时，通知是否静音。小时是 0 到 23 的整数。

- 免打扰时段从 start 开始，持续到 end。start 那个小时静音，end 那个小时不静音。
- 如果 end 早于 start，免打扰时段会跨过午夜，到第二天才结束。
- 如果 start 和 end 相等，就没有免打扰时段。`,
  message:
    '一天是个圆，所以我就把它当圆来处理。跨午夜和起止相等的情况都没了，因为它们从来就不特殊。',
  explanation:
    '两边都是从 start 起顺时针走过的距离，加上 24 是为了不出现负数。从 start 走，先到某个小时、后到 end，这个小时才静音。如果 start 等于 end，时长就是 0，没有距离小于 0，所以什么时候都不静音。',
  refusals: {
    'Pass exactly three arguments: hour, start, end.': '必须正好传 3 个参数：hour、start、end。',
    'hour, start and end must be whole numbers from 0 to 23.':
      'hour、start 和 end 必须是 0 到 23 的整数。',
  },
} satisfies PuzzleTexts;
