import type { PuzzleTexts } from '../types';

export default {
  title: '一行合并用户设置',
  spec: `返回某个用户实际使用的设置：以默认值为底，再叠上用户自己的选择。

- 一共有三项设置：dark、alerts.email 和 alerts.sms。每项是 true 或 false。alerts 是一个分组，包含其中两项。
- defaults 包含全部三项，形如：{ dark: false, alerts: { email: true, sms: false } }。
- user 的结构相同，但只包含用户选过的设置。每一项都可以缺，整个 alerts 也可以缺。{} 和 { alerts: {} } 都可以。
- user 里有的设置，只替换这一项的默认值。其他设置都保持默认值。
- 结果是一个新对象，包含全部三项设置，结构和键的顺序与 defaults 相同。两个参数都不得修改。
- 不允许有其他的键，而且键必须按上面的顺序出现：dark 在 alerts 之前，email 在 sms 之前。`,
  message:
    '那两个循环手动做的事，对象展开早就会做：后面的键覆盖前面的。函数体现在只有一行，没剩下多少可维护的。',
  explanation:
    '展开只复制一层。user 里有 alerts 分组时，它会替换掉整个默认分组，所以用户没选过的设置会丢掉，而不是保持默认值。旧的循环是在每个分组里逐项合并的。',
  incident: '开了短信提醒的客户再也收不到邮件，包括解释原因的那封',
  refusals: {
    'Pass exactly two arguments: defaults, user.': '必须正好传 2 个参数：defaults、user。',
    'defaults must be an object with only the keys dark and alerts, in that order.':
      'defaults 必须是对象，只能有 dark 和 alerts 两个键，并按这个顺序排列。',
    'user must be an object with only the keys dark and alerts, in that order.':
      'user 必须是对象，只能有 dark 和 alerts 两个键，并按这个顺序排列。',
    'defaults.alerts must be an object with only the keys email and sms, in that order.':
      'defaults.alerts 必须是对象，只能有 email 和 sms 两个键，并按这个顺序排列。',
    'user.alerts must be an object with only the keys email and sms, in that order.':
      'user.alerts 必须是对象，只能有 email 和 sms 两个键，并按这个顺序排列。',
    'Every setting in defaults must be true or false.':
      'defaults 中的每项设置必须是 true 或 false。',
    'Every setting in user must be true or false.': 'user 中的每项设置必须是 true 或 false。',
    'defaults must hold all three settings: dark, alerts.email and alerts.sms.':
      'defaults 必须包含全部三项设置：dark、alerts.email 和 alerts.sms。',
  },
} satisfies PuzzleTexts;
