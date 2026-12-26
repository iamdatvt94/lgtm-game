import type { Puzzle } from '../types';

const before = `function mergeSettings(defaults, user) {
  const merged = {};
  for (const key of Object.keys(defaults)) {
    const base = defaults[key];
    const chosen = user[key];
    if (typeof base !== 'object') {
      merged[key] = chosen ?? base;
      continue;
    }
    merged[key] = {};
    for (const name of Object.keys(base)) {
      merged[key][name] = chosen?.[name] ?? base[name];
    }
  }
  return merged;
}`;

const after = `function mergeSettings(defaults, user) {
  return { ...defaults, ...user };
}`;

const accepts = `function accepts(...args) {
  if (args.length !== 2) return "Pass exactly two arguments: defaults, user.";
  const isPlain = (value) =>
    typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;
  const inOrder = (value, names) => {
    let next = 0;
    for (const key of Object.keys(value)) {
      next = names.indexOf(key, next) + 1;
      if (next === 0) return false;
    }
    return true;
  };
  const check = (label, settings, complete) => {
    if (!isPlain(settings) || !inOrder(settings, ["dark", "alerts"])) {
      return label + " must be an object with only the keys dark and alerts, in that order.";
    }
    const keys = Object.keys(settings);
    const found = keys.includes("dark") ? [settings.dark] : [];
    if (keys.includes("alerts")) {
      if (!isPlain(settings.alerts) || !inOrder(settings.alerts, ["email", "sms"])) {
        return label + ".alerts must be an object with only the keys email and sms, in that order.";
      }
      found.push(...Object.values(settings.alerts));
    }
    if (!found.every((value) => typeof value === "boolean")) {
      return "Every setting in " + label + " must be true or false.";
    }
    if (complete && found.length !== 3) {
      return label + " must hold all three settings: dark, alerts.email and alerts.sms.";
    }
    return true;
  };
  const problem = check("defaults", args[0], true);
  return problem === true ? check("user", args[1], false) : problem;
}`;

export const userSettings: Puzzle = {
  id: 'user-settings',
  since: 2,
  title: 'Merge user settings in one line',
  agent: 'Three-Dots Theo',
  spec: `Returns the settings to use for one user: the defaults, with the user's own choices on top.

- There are three settings: dark, alerts.email and alerts.sms. Each is true or false. alerts is a group that holds two of them.
- defaults holds all three, like this: { dark: false, alerts: { email: true, sms: false } }.
- user has the same layout but holds only what the user chose. Each setting may be missing, and so may alerts as a whole. {} and { alerts: {} } are fine.
- A setting that user holds replaces the default for that one setting. Every other setting keeps its default.
- The result is a new object that holds all three settings, with the same layout and key order as defaults. Neither argument is changed.
- No other keys are allowed, and keys must come in the order shown: dark before alerts, and email before sms.`,
  message:
    'Object spread already does what the two loops did by hand: later keys win. The body is now a single line, which leaves very little to maintain.',
  fn: 'mergeSettings',
  params: [
    { name: 'defaults', type: '{ dark: boolean, alerts: { email: boolean, sms: boolean } }' },
    { name: 'user', type: '{ dark?: boolean, alerts?: { email?: boolean, sms?: boolean } }' },
  ],
  exampleInput:
    '{ "dark": false, "alerts": { "email": true, "sms": false } }, { "alerts": { "email": false, "sms": true } }',
  before,
  after,
  reference: before,
  accepts,
  verdict: 'bug',
  breakingInput: '{ dark: false, alerts: { email: true, sms: false } }, { alerts: { sms: true } }',
  explanation:
    'Spread copies one level only. When user holds an alerts group, that group replaces the whole default group, so a setting the user did not choose is lost instead of keeping its default. The old loops merged each group setting by setting.',
  incident:
    'Customers who switched on text alerts no longer get emails, including the one explaining why',
  incidentCost: 60_000,
};
