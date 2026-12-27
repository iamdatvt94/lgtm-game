import type { PuzzleTexts } from '../types';

export default {
  title: 'Tab 补全：排好序，只比两个名字',
  spec: `返回在命令行按下 Tab 键时补全的内容：数组中所有名字共有的最长开头。

- names 含 0 到 10 个字符串。每个长 0 到 20 个字符，只含可打印 ASCII 字符（编码 32 到 126，从空格到 ~）。
- 区分大小写。
- 只有一个名字时，结果就是这个名字。如果这些名字的第一个字符不全相同，或者数组为空，结果是空字符串。
- 不得修改 names。`,
  message:
    '遍历每个名字的循环没了。排序之后，差别最大的两个名字在两头，所以只比较第一个和最后一个。中间的名字已接到通知：这里不再需要它们了。',
  explanation:
    '在排好序的数组里，每个名字都在第一个和最后一个之间。如果两个字符串有共同的前缀，排在它们之间的名字也一定以这个前缀开头，所以两头就决定了答案。排序用的是副本，names 没有被修改；比较的是字符编码，在每台机器上都一样。',
  refusals: {
    'Pass exactly one argument: names.': '必须正好传 1 个参数：names。',
    'names must be a list of strings.': 'names 必须是字符串数组。',
    'names can hold at most 10 strings.': 'names 最多包含 10 个字符串。',
    'Each name must be 0 to 20 printable ASCII characters long.':
      '每个名字必须由 0 到 20 个可打印 ASCII 字符组成。',
  },
} satisfies PuzzleTexts;
