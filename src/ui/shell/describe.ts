import type { DecisionOutcome } from '../../game/log';
import type { Texts } from '../languages/types';
import type { Facts, Screen } from './facts';

/**
 * The picture in words: what just changed, and everything that can be seen. `news` is false in
 * practice, which changes nothing: the latest decision in the log is an old one then.
 */
export function describe(
  t: Texts['company'],
  { name, health, decisions, ended }: Facts,
  screen: Screen,
  news: boolean,
) {
  const broke = ended && health === 0;
  const count = (wanted: DecisionOutcome) =>
    decisions.filter(({ outcome }) => outcome === wanted).length;
  const [caught, clean, bugs, blocked] = [
    count('caught'),
    count('shipped-clean'),
    count('shipped-bug'),
    count('blocked'),
  ];
  const when = broke ? t.closed(name) : ended ? t.atDawn(name) : t.atNight(name);
  const latest = decisions.at(-1);
  const decided = news && (screen === 'proof' || screen === 'receipt' || screen === 'outage');
  return {
    label: decided && latest ? `${when} ${t.news[latest.outcome]}` : when,
    list: [
      broke ? t.oneLight : health < 0.42 ? t.someDark : t.allLight,
      health < 0.5 && (!ended || broke) && t.rain,
      caught > 0 && t.caught(caught),
      clean > 0 && t.clean(clean),
      bugs > 0 && t.outages(bugs),
      blocked > 0 && t.blocked(blocked),
    ].filter((fact) => fact !== false),
  };
}
