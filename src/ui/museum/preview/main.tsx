import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { loadLog } from '../../../game/logStorage';
import { puzzles } from '../../../puzzles';
import * as lanes from '../../lanes';
import * as museum from '..';
import '../../styles/index.css';

/**
 * Development only. `museum.html` shows the museum of the decision log in this browser.
 * `?pictures=no` leaves the lanes out, `?pictures=broken` makes them fail, `?start` offers a shift, and `?fixed=shipping-fee` treats that
 * bug as repaired, so that no input shows it any more.
 */
const query = new URLSearchParams(location.search);
const events: string[] = [];
Object.assign(window, { events });

// The page that loads a part later also adds its styles.
for (const part of [lanes, museum]) {
  if (!('css' in part)) continue;
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(String(part.css));
  document.adoptedStyleSheets.push(sheet);
}

const shown = puzzles.map((puzzle) =>
  puzzle.id === query.get('fixed') ? { ...puzzle, after: puzzle.reference } : puzzle,
);

const pictures = {
  no: null,
  broken: {
    ...lanes,
    Lanes() {
      throw new Error('A picture broke.');
    },
  },
}[query.get('pictures') ?? ''];

const entriesNow = () => loadLog()?.entries ?? [];

function Page() {
  const [entries, setEntries] = useState(entriesNow);
  useEffect(() => {
    const refresh = () => setEntries(entriesNow());
    addEventListener('storage', refresh);
    return () => removeEventListener('storage', refresh);
  }, []);
  return (
    <museum.Museum
      entries={entries}
      puzzles={shown}
      pictures={pictures === undefined ? lanes : pictures}
      leaveLabel="Back to the report"
      onLeave={() => events.push('leave')}
      onStart={query.has('start') ? () => events.push('start') : undefined}
    />
  );
}

render(<Page />, document.getElementById('root')!);
