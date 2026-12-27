import type { PuzzleTexts } from '../types';

export default {
  title: '串起字符串方法，拼出胸牌缩写',
  spec: `返回印在会议胸牌上的姓名缩写：取 name 中每个单词的第一个字母，转成大写，按单词的顺序排列，中间不加任何东西。

- name 长 0 到 40 个字符，只含字母 a 到 z、A 到 Z 和空格。
- 单词是一段连续的字母。单词之间由一个或多个空格隔开，name 的开头和结尾也可以有空格。
- 如果 name 里没有单词，结果是空字符串。`,
  message:
    '循环和它的标志变量都没了。名字先 trim，再拆成单词，每个单词交出自己的首字母。名字里什么都没有的，照样领到一张空白胸牌。',
  explanation:
    'split(" ") 见到每一个空格都切一刀，所以两个连续的空格之间会多出一个空单词。空单词没有首字母，word[0] 是 undefined，对它调用 toUpperCase 就会抛出错误。旧代码不管连着几个空格，都当成一个间隔。',
  incident: '一位嘉宾的名字里有两个空格，大会签到就此卡住，队伍排进了停车场',
  refusals: {
    'Pass exactly one argument: name.': '必须正好传 1 个参数：name。',
    'name must be a string.': 'name 必须是字符串。',
    'name can be at most 40 characters long.': 'name 最长 40 个字符。',
    'name can hold only the letters a to z and A to Z, and spaces.':
      'name 只能包含字母 a 到 z、A 到 Z 和空格。',
  },
} satisfies PuzzleTexts;
