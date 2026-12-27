import type { PuzzleTexts } from '../types';

export default {
  title: '查表计算 dayOfYear，不再循环',
  spec: `返回工厂印在每个纸箱上的日序，即当天是一年中的第几天：1 月 1 日是 1，12 月 31 日是 365 或 366。

- year 是 2000 到 2199 的整数。month 是 1 到 12 的整数。
- day 是从 1 到当月天数的整数。
- 4 月、6 月、9 月和 11 月有 30 天。2 月在闰年有 29 天，在其他年份有 28 天。其余月份有 31 天。
- 能被 4 整除的年份是闰年。但能被 100 整除的年份，只有同时能被 400 整除才是闰年。`,
  message:
    '包装线每装一个纸箱就调用一次，每次都要把日历一个月一个月走一遍。日历又不常变，所以我干脆抄成了一张表。',
  explanation:
    '旧代码知道，能被 100 整除的年份，只有同时能被 400 整除才是闰年。新代码只看年份能不能被 4 整除，于是给 2100 年安排了一个并不存在的 2 月 29 日。从 2100 年 3 月 1 日到 12 月 31 日，每一天的结果都大了 1。',
  incident: '工厂坚称 2100 年有 366 天，召回酸奶时召错了一天的货',
  refusals: {
    'Pass exactly three arguments: year, month, day.': '必须正好传 3 个参数：year、month、day。',
    'year must be a whole number from 2000 to 2199.': 'year 必须是 2000 到 2199 的整数。',
    'month must be a whole number from 1 to 12.': 'month 必须是 1 到 12 的整数。',
    'day must be a whole number from # to # in that month.': '在这个月，day 必须是 # 到 # 的整数。',
  },
} satisfies PuzzleTexts;
