import type { PuzzleTexts } from '../types';

export default {
  title: '不用除法，找出下一个预约时段',
  spec: `从给定时刻起（含该时刻），找出第一个开始的预约时段，返回它的开始时刻。时刻用从零点起的分钟数表示。

- slot 是一个时段的长度，单位为分钟。时段在 0 和 slot 的每个倍数处开始：0、slot、2 * slot，依此类推。
- 如果 minute 正好是某个时段的开始，结果就是 minute 本身。
- minute 是 0 到 1439 的整数。slot 是 1 到 240 的整数。
- 时段会越过一天的结尾继续排下去，所以结果可以是 1440 或更大。`,
  message:
    '把分钟数除一遍，只为了再乘回去，我一直看着别扭。这个版本先问下一个时段还有多远，再加上去。整数进，整数出。',
  explanation:
    'minute % slot 是上一个时段开始之后过去的时间，所以 slot 减去它，就是离下一个时段还要等多久。当 minute 正好是时段的开始时，算出的等待是一整个时段，第二个 % slot 把它变成 0。两个数都是整数，也从不为负，所以余数不会是负数。',
  refusals: {
    'Pass exactly two arguments: minute, slot.': '必须正好传 2 个参数：minute、slot。',
    'minute must be a whole number from 0 to 1439.': 'minute 必须是 0 到 1439 的整数。',
    'slot must be a whole number from 1 to 240.': 'slot 必须是 1 到 240 的整数。',
  },
} satisfies PuzzleTexts;
