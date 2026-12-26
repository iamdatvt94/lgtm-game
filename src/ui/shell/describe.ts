import type { DecisionOutcome } from '../../game/log';
import type { Facts, Screen } from './facts';

const NEWS: Record<DecisionOutcome, string> = {
  caught: 'A bug in a jar has joined the collection.',
  'shipped-clean': 'The company has grown a little.',
  'shipped-bug': 'Smoke is coming out of one room.',
  blocked: 'The stack of blocked paper has grown.',
};

const many = (count: number, one: string, more: string) =>
  count === 1 ? `1 ${one}` : `${count} ${more}`;

/**
 * The picture in words: what just changed, and everything that can be seen. `news` is false in
 * practice, which changes nothing: the latest decision in the log is an old one then.
 */
export function describe({ name, health, decisions, ended }: Facts, screen: Screen, news: boolean) {
  const broke = ended && health === 0;
  const count = (wanted: DecisionOutcome) =>
    decisions.filter(({ outcome }) => outcome === wanted).length;
  const [caught, clean, bugs, blocked] = [
    count('caught'),
    count('shipped-clean'),
    count('shipped-bug'),
    count('blocked'),
  ];
  const when = broke ? `${name} has closed.` : `${name} at ${ended ? 'dawn' : 'night'}.`;
  const latest = decisions.at(-1);
  const decided = news && (screen === 'proof' || screen === 'receipt' || screen === 'outage');
  return {
    label: decided && latest ? `${when} ${NEWS[latest.outcome]}` : when,
    list: [
      broke
        ? 'Only the office still has light.'
        : health < 0.42
          ? 'Some of the rooms are dark.'
          : 'All the lights are on.',
      health < 0.5 && (!ended || broke) && 'It is raining.',
      caught > 0 && `${many(caught, 'caught bug is', 'caught bugs are')} on display.`,
      clean > 0 && `${many(clean, 'good change has', 'good changes have')} made it grow.`,
      bugs > 0 && `${many(bugs, 'outage has', 'outages have')} left a mark.`,
      blocked > 0 && `${many(blocked, 'blocked request is', 'blocked requests are')} on the pile.`,
    ].filter((fact) => fact !== false),
  };
}
