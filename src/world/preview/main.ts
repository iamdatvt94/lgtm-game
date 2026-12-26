import { createWorld, type WorldEvent, type WorldState } from '..';
import { createStage } from '../stage';
import { after } from '../state';
import { scenarios, type Scenario } from './scenarios';

/** Development only: try the world by hand, or drive it from a test through `window.preview`. */
const canvas = document.querySelector('canvas')!;
const controls = document.querySelector('form')!;

const decision = (
  outcome: 'caught' | 'shipped-clean' | 'shipped-bug' | 'blocked',
  health: number,
) =>
  ({ type: 'decision', decision: { id: `now/${outcome}`, outcome }, health }) satisfies WorldEvent;

const events = {
  'review-started': { type: 'review-started' },
  probing: { type: 'probing' },
  miss: { type: 'miss' },
  caught: decision('caught', 0.75),
  'shipped-clean': decision('shipped-clean', 0.7),
  'shipped-bug': decision('shipped-bug', 0.3),
  blocked: decision('blocked', 0.55),
  survived: { type: 'shift-ended', survived: true },
  bankrupt: { type: 'shift-ended', survived: false },
} satisfies Record<string, WorldEvent>;

const preview = {
  canvas,
  scenarios,
  events,
  createWorld,
  createStage,
  after,
  /** Frames drawn so far, by any world on the page. */
  drawn: 0,
};
declare global {
  interface Window {
    preview: typeof preview;
  }
}
window.preview = preview;

const { clear } = WebGL2RenderingContext.prototype;
WebGL2RenderingContext.prototype.clear = function (mask) {
  if (mask & this.COLOR_BUFFER_BIT) preview.drawn++;
  clear.call(this, mask);
};

const query = new URLSearchParams(location.search);
canvas.className = query.get('size') ?? 'strip';

function choice(label: string, options: readonly string[]): HTMLSelectElement {
  const select = document.createElement('select');
  select.ariaLabel = label;
  select.append(...options.map((option) => new Option(option)));
  controls.append(select);
  return select;
}

if (!query.has('bare')) {
  const seed = choice('Seed', ['1', '2', '3', '4', '5', '6', '7', '8']);
  const scenario = choice('Company', Object.keys(scenarios));
  const size = choice('Size', ['strip', 'panel', 'poster']);
  const picture = (): WorldState => ({
    ...scenarios[scenario.value as Scenario],
    seed: Number(seed.value),
  });
  const world = createWorld(canvas, {
    state: picture(),
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    onLost: () => controls.replaceChildren('The graphics context was lost.'),
  });
  controls.addEventListener('change', () => {
    canvas.className = size.value;
    world.setState(picture());
    world.resize();
  });
  window.addEventListener('resize', () => world.resize());
  for (const [name, event] of Object.entries(events)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.addEventListener('click', () => world.apply(event));
    controls.append(button);
  }
}
