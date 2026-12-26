import type { Puzzle } from '../types';

const before = `function isAllowed(role, action) {
  switch (role) {
    case 'viewer':
      return action === 'view';
    case 'editor':
      return action === 'view' || action === 'comment' || action === 'edit';
    case 'owner':
      return (
        action === 'view' ||
        action === 'comment' ||
        action === 'edit' ||
        action === 'invite' ||
        action === 'close_workspace'
      );
    default:
      return false;
  }
}`;

const after = `const GRANTS = {
  viewer: { view: true },
  editor: { view: true, comment: true, edit: true },
  owner: {
    view: true,
    comment: true,
    edit: true,
    invite: true,
    close_workspace: true,
  },
};

function isAllowed(role, action) {
  const granted = GRANTS[role];
  if (!granted) {
    return false;
  }
  return Boolean(granted[action]);
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 2) return "Pass exactly two arguments: role, action.";
  const isName = (value) => typeof value === "string" && /^[a-z_]{1,20}$/.test(value);
  if (!isName(args[0])) return "role must be 1 to 20 characters, each a to z or an underscore.";
  if (!isName(args[1])) return "action must be 1 to 20 characters, each a to z or an underscore.";
  return true;
}`;

export const roleTable: Puzzle = {
  id: 'role-table',
  since: 2,
  title: 'Move the workspace roles into a table',
  agent: 'Table-Driven Tina',
  spec: `Tells whether a member of a workspace may do something. Returns true or false.

- A viewer may: view.
- An editor may: view, comment, edit.
- An owner may: view, comment, edit, invite, close_workspace.
- Nothing else is allowed. A role or an action that is not listed above gets false.
- role and action are strings of 1 to 20 characters. Each character is a lower-case letter from a to z or an underscore.`,
  message:
    'The switch grew a new case every time product invented a role. The rules are now one table that reads like the spec, and the next role is a one-line change.',
  fn: 'isAllowed',
  params: [
    { name: 'role', type: 'string' },
    { name: 'action', type: 'string' },
  ],
  exampleInput: '"editor", "comment"',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'bug',
  breakingInput: '"viewer", "constructor"',
  explanation:
    'A plain object is not an empty table: it inherits properties such as constructor from Object.prototype. Looking up a name like that finds the inherited value, which is truthy, so the check returns true for an action no role was given. The switch only matched the names written in it.',
  incident: 'Audit finds every member is allowed to "constructor"; nobody can say what that does',
  incidentCost: 110_000,
};
