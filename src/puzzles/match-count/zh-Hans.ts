import type { PuzzleTexts } from '../types';

export default {
  title: '改用正则表达式，统计搜索匹配数',
  spec: `统计搜索词 term 在一行文本 text 中出现多少次。这个数字显示在每条搜索结果旁边。

- text 长 0 到 80 个字符，term 长 1 到 6 个字符。两者都只含可打印 ASCII 字符（编码 32 到 126，从空格到 ~）。
- 只有与 term 完全相同的才算。区分大小写。
- 从左到右查找，匹配互不重叠：找到一处之后，紧接着从它后面继续找。所以 "aa" 在 "aaaaa" 中找到 2 次。`,
  message:
    '手写的搜索循环没了。现在由正则引擎来扫描，g 标志让它找出所有匹配，一个都没有时仍然是 0。',
  explanation:
    'new RegExp(term) 把 term 当成模式，而不是普通文本。在 "C++" 里，第二个 + 没有东西可以重复，所以构造模式时就抛出错误。别的词则错得悄无声息："1.5" 会把 "125" 也算进去，因为点号匹配任意字符。',
  incident: '招聘页一搜 "C++" 就崩溃，应聘者以为这是第一道面试题',
  refusals: {
    'Pass exactly two arguments: text, term.': '必须正好传 2 个参数：text、term。',
    'text must be a string of 0 to 80 printable ASCII characters.':
      'text 必须是由 0 到 80 个可打印 ASCII 字符组成的字符串。',
    'term must be a string of 1 to 6 printable ASCII characters.':
      'term 必须是由 1 到 6 个可打印 ASCII 字符组成的字符串。',
  },
} satisfies PuzzleTexts;
