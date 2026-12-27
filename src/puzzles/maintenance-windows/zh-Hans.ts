import type { PuzzleTexts } from '../types';

export default {
  title: '数着打开的窗口，合并维护窗口',
  spec: `把维护窗口合并成覆盖同样时间的最短数组。

- 每个窗口是二元组 [start, end]，两个值都是 0 到 1440 的整数分钟，start 小于 end。
- 窗口有重叠，或者一个窗口结束的那一分钟正好是另一个开始的那一分钟，就合并成一个窗口。
- 结果按 start 从小到大排列。输入含 0 到 20 个窗口，顺序不限，可以有重复，且不得被修改。`,
  message:
    '从一天的开头走到结尾，数着有几个窗口开着。数到零，一个合并好的窗口就完成了。状态页接下来也要这个数，省得再重写一遍。',
  explanation:
    '危险的时刻，是一个窗口结束、另一个同时开始。在同一分钟，排序把开始（+1）放在结束（-1）前面，所以计数在那里不会归零，窗口也就连在一起。嵌套和重复的窗口只会让计数更高。',
  refusals: {
    'Pass exactly one argument: windows.': '必须正好传 1 个参数：windows。',
    'windows must be a list of [start, end] pairs.':
      'windows 必须是由二元组 [start, end] 组成的数组。',
    'windows can hold at most 20 pairs.': 'windows 最多包含 20 个二元组。',
    'Each window must be a [start, end] pair.': '每个窗口必须是二元组 [start, end]。',
    'start and end must be whole numbers from 0 to 1440.': 'start 和 end 必须是 0 到 1440 的整数。',
    'Each window must start before it ends.': '每个窗口的 start 必须小于 end。',
  },
} satisfies PuzzleTexts;
