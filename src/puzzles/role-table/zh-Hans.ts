import type { PuzzleTexts } from '../types';

export default {
  title: '把工作区角色搬进一张表',
  spec: `判断工作区的成员能否做某件事。返回 true 或 false。

- viewer 可以：view。
- editor 可以：view、comment、edit。
- owner 可以：view、comment、edit、invite、close_workspace。
- 其他一律不允许。上面没有列出的角色或操作，结果是 false。
- role 和 action 是长 1 到 20 个字符的字符串。每个字符是小写字母 a 到 z 或下划线。`,
  message:
    '产品每发明一个角色，switch 就多一个 case。现在规则就是一张表，读起来和需求一样，下次加角色只改一行。',
  explanation:
    '普通对象不是一张空表：它从 Object.prototype 继承了 constructor 之类的属性。查这样的名字，会查到继承来的值，而它是 truthy，于是一个没授予任何角色的操作也返回了 true。旧的 switch 只匹配写在里面的名字。',
  incident: '审计发现人人都有权执行 "constructor"，没人说得清那是干什么的',
  refusals: {
    'Pass exactly two arguments: role, action.': '必须正好传 2 个参数：role、action。',
    'role must be 1 to 20 characters, each a to z or an underscore.':
      'role 必须长 1 到 20 个字符，每个字符是 a 到 z 或下划线。',
    'action must be 1 to 20 characters, each a to z or an underscore.':
      'action 必须长 1 到 20 个字符，每个字符是 a 到 z 或下划线。',
  },
} satisfies PuzzleTexts;
