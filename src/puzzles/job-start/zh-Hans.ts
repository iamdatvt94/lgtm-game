import type { PuzzleTexts } from '../types';

export default {
  title: '精简定时任务的 12 小时制换算',
  spec: `把定时任务的开始时间从 12 小时制换算成从零点起的分钟数，范围是 0 到 1439。

- hour 是 1 到 12 的整数。minute 是 0 到 59 的整数。period 是 "AM" 或 "PM"，必须大写。
- AM 指前半天，从午夜零点开始，这一刻写作 12:00 AM。先是 12:00 AM 到 12:59 AM，然后是 1:00 AM 到 11:59 AM。
- PM 指后半天，从正午开始，这一刻写作 12:00 PM。先是 12:00 PM 到 12:59 PM，然后是 1:00 PM 到 11:59 PM。`,
  message: '四个分支，就为了读两个字母。只有下午才需要多加 12 小时，所以现在代码只问这一件事。',
  explanation:
    '新代码不动 12 PM，这是对的，但它连 12 AM 也没动。午夜后的那个小时写作 12，必须换算成 0 点，所以定在 12:30 AM 的任务现在会在中午 12:30 开始。',
  incident: '夜间备份在正午启动，把午餐高峰一起带崩了',
  refusals: {
    'Pass exactly three arguments: hour, minute, period.':
      '必须正好传 3 个参数：hour、minute、period。',
    'hour must be a whole number from 1 to 12.': 'hour 必须是 1 到 12 的整数。',
    'minute must be a whole number from 0 to 59.': 'minute 必须是 0 到 59 的整数。',
    'period must be "AM" or "PM", in capital letters.': 'period 必须是大写的 "AM" 或 "PM"。',
  },
} satisfies PuzzleTexts;
