import { render } from 'preact';
import { useState } from 'preact/hooks';
import { drawInput, parseArgs } from '../../../drawings';
import { Lanes, Sketch, type LanesProps } from '..';
import { SCENARIOS, type Scenario } from './scenarios';
import '../../styles/base.css';
import '../lanes.css';
import './preview.css';

/**
 * Development only. `lanes.html` shows every scenario. `?only=marks-split` shows one, `size=evidence`
 * uses the taller lanes, and `play` waits for the Run button.
 */
const query = new URLSearchParams(location.search);
const only = query.get('only');
const size = query.get('size') === 'evidence' ? 'evidence' : 'bench';

const events: string[] = [];
Object.assign(window, { events });

function Card({ name, scenario, play }: { name: string; scenario: Scenario; play: boolean }) {
  const { title, names, result, drawing } = scenario;
  const [shown, setShown] = useState<LanesProps['result']>(play ? null : result);
  const [typed, setTyped] = useState('');
  const args = parseArgs(result.input);
  const sketch = args && drawInput(drawing, args, names);
  return (
    <section data-scenario={name}>
      <h2>{title}</h2>
      <div className="slip">{sketch && <Sketch sketch={sketch} size={size} />}</div>
      <Lanes
        result={shown}
        drawing={drawing}
        size={size}
        play={play}
        onPrint={(count) => events.push(`print ${count}`)}
        onSplit={() => events.push('split')}
        onEnd={() => events.push('end')}
      />
      {play && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            events.push('run');
            setShown({ ...result });
          }}
        >
          <input
            aria-label="Input"
            value={typed}
            onInput={(e) => setTyped(e.currentTarget.value)}
          />
          <button type="submit">Run</button>
          <button type="button" onClick={() => events.push('approve')}>
            Approve
          </button>
        </form>
      )}
    </section>
  );
}

const cards = Object.entries(SCENARIOS).filter(([name]) => !only || name === only);

render(
  <>
    {cards.map(([name, scenario]) => (
      <Card key={name} name={name} scenario={scenario} play={query.has('play')} />
    ))}
  </>,
  document.getElementById('root')!,
);
