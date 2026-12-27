import type { PuzzleTexts } from '../types';

export default {
  title: '每次砍掉一半，找出插入位置',
  spec: `在一个始终有序的数组里，找出新的传感器读数该放在哪里。

- readings 含 0 到 20 个整数，每个从 0 到 1000，按升序排列。读数可以相同。
- value 是 0 到 1000 的整数。
- 返回第一个大于或等于 value 的读数的下标。如果没有这样的读数，返回数组的长度。
- 所以，把 value 插入到这个下标，数组仍然有序；如果数组里已有与 value 相等的读数，value 插在它们前面。
- 函数不得修改 readings。`,
  message:
    '以前每次都从数组开头扫起。现在每一步都把范围减半，二十个读数最多看五次。hi 从末尾再往后一位开始，这是故意的。',
  explanation:
    '答案始终在 lo 到 hi 之间，两端都包括在内。这就是 hi 从数组长度开始的原因：所有读数都更小时，答案就是数组长度。mid 总是小于 hi，所以代码不会读到数组末尾之外。hi = mid 保留可能是答案的读数，lo = mid + 1 排除不可能是答案的，所以 lo 与 hi 相遇时，指向的就是第一个不小于 value 的读数。',
  refusals: {
    'Pass exactly two arguments: readings, value.': '必须正好传 2 个参数：readings、value。',
    'readings must be a list of numbers.': 'readings 必须是数字数组。',
    'readings can hold at most 20 numbers.': 'readings 最多包含 20 个数字。',
    'Each reading must be a whole number from 0 to 1000.': '每个读数必须是 0 到 1000 的整数。',
    'readings must be in ascending order.': 'readings 必须按升序排列。',
    'value must be a whole number from 0 to 1000.': 'value 必须是 0 到 1000 的整数。',
  },
} satisfies PuzzleTexts;
