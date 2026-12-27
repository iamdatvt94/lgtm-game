import type { PuzzleTexts } from '../types';

export default {
  title: '找出间隔最小的两班车，不用两两比较',
  spec: `返回同一个公交站任意两班车发车时刻的最小间隔，单位为分钟。

- departures 含 2 到 20 个整数，每个从 0 到 1439：即每班车的发车时刻，用从零点起的分钟数表示。顺序不限。
- 两班车的间隔是较晚的时刻减去较早的时刻，所以不会是负数。同一分钟发车的两班车，间隔为 0。
- 函数不得修改 departures。`,
  message:
    '每班车都和其他所有车比一遍，时刻表就是这么晚点的。发车时刻排好序之后，最近的两班一定挨在一起，所以把相邻的看一遍就够了。',
  explanation:
    '不传比较函数时，sort() 把数字当文本排，10 会排在 9 前面，数组就不是按数值大小排的。这样相邻两个数相减的顺序就反了，最小间隔成了负数。应该写成 sort((a, b) => a - b)。',
  incident: '公交时刻表出现 -1 分钟的间隔，建议乘客在到达车站之前上车',
  refusals: {
    'Pass exactly one argument: departures.': '必须正好传 1 个参数：departures。',
    'departures must be a list of numbers.': 'departures 必须是数字数组。',
    'departures must hold 2 to 20 numbers.': 'departures 必须包含 2 到 20 个数字。',
    'Each departure must be a whole number from 0 to 1439.':
      '每个发车时刻必须是 0 到 1439 的整数。',
  },
} satisfies PuzzleTexts;
