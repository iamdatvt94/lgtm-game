import type { PuzzleTexts } from '../types';

export default {
  title: '限流器：不再保存每个请求',
  spec: `决定放行一个客户端的哪些请求。返回一个数组，按顺序给出每个请求的 true（放行）或 false（拒绝）。

- times 是每个请求到达的秒数：0 到 30 个整数，每个从 0 到 3600，按升序排列。秒数可以相同，这时按数组中的顺序处理。
- 对第 t 秒到达的请求，如果在它之前已放行的请求中，秒数大于 t - 60 的有 limit 个或更多，就拒绝它。否则放行。
- 被拒绝的请求不计入限额。
- limit 是 1 到 10 的整数。`,
  message:
    '以前为了数个数，把每个放行的请求都存了下来。现在只有一个计数器和一个时间戳，内存占用再也不取决于我们有多受欢迎。',
  explanation:
    '需求是从每个请求往回看 60 秒。新代码在窗口打开 60 秒后把计数器清零，忘了这个窗口后半段的请求。limit 为 2 时，第 0、50、60 和 70 秒的请求全部放行，尽管 50、60 和 70 前后只差 20 秒。',
  incident: '限流器败给了一个很会掐时间的客户端',
  refusals: {
    'Pass exactly two arguments: times, limit.': '必须正好传 2 个参数：times、limit。',
    'times must be a list of numbers.': 'times 必须是数字数组。',
    'times can hold at most 30 numbers.': 'times 最多包含 30 个数字。',
    'Each time must be a whole number from 0 to 3600.': '每个秒数必须是 0 到 3600 的整数。',
    'times must be in ascending order.': 'times 必须按升序排列。',
    'limit must be a whole number from 1 to 10.': 'limit 必须是 1 到 10 的整数。',
  },
  words: { allowed: '放行', refused: '拒绝', request: '请求' },
} satisfies PuzzleTexts;
