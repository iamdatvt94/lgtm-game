import * as fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSound, type AudioHost, type SoundName } from './index';

/* A small Web Audio that plays nothing and writes down what it is asked to do. */

type Step = ['set' | 'ramp', value: number, time: number];

class Param {
  steps: Step[] = [];
  constructor(public value: number) {}
  setValueAtTime(value: number, time: number) {
    this.steps.push(['set', value, time]);
  }
  exponentialRampToValueAtTime(value: number, time: number) {
    this.steps.push(['ramp', value, time]);
  }
}

class Wire {
  to: Wire[] = [];
  connect(node: Wire) {
    this.to.push(node);
    return node;
  }
  disconnect() {
    this.to = [];
  }
}

class Gain extends Wire {
  gain = new Param(1);
}

class Filter extends Wire {
  type = 'lowpass';
  frequency = new Param(350);
}

class Source extends Wire {
  starts: number[][] = [];
  stops: number[][] = [];
  start(...when: number[]) {
    this.starts.push(when);
  }
  stop(...when: number[]) {
    this.stops.push(when);
  }
}

class Oscillator extends Source {
  type = 'sine';
  frequency = new Param(440);
}

class Tape {
  samples: Float32Array;
  constructor(
    public channels: number,
    length: number,
    public rate: number,
  ) {
    this.samples = new Float32Array(length);
  }
  getChannelData() {
    return this.samples;
  }
}

class BufferSource extends Source {
  buffer: Tape | null = null;
  loop = false;
}

interface Faults {
  /** What `new AudioContext()` does. */
  create?: () => void;
  /** State of a new context. */
  state?: string;
  /** Names of methods that throw. */
  broken?: string[];
  /** What `resume` gives back. By default it starts the context at once. */
  resume?: (context: Context) => unknown;
}

class Context {
  state: string;
  currentTime = 0;
  sampleRate = 8000;
  destination = new Wire();
  sources: Source[] = [];
  gains: Gain[] = [];
  calls: string[] = [];

  constructor(private faults: Faults) {
    faults.create?.();
    this.state = faults.state ?? 'running';
  }
  private did(name: string) {
    this.calls.push(name);
    if (this.faults.broken?.includes(name)) throw new Error(`${name} is broken`);
  }
  private keep<Kind extends Source>(source: Kind) {
    this.sources.push(source);
    return source;
  }
  createBuffer(channels: number, length: number, rate: number) {
    this.did('createBuffer');
    return new Tape(channels, length, rate);
  }
  createGain() {
    this.did('createGain');
    const gain = new Gain();
    this.gains.push(gain);
    return gain;
  }
  createOscillator() {
    this.did('createOscillator');
    return this.keep(new Oscillator());
  }
  createBufferSource() {
    this.did('createBufferSource');
    return this.keep(new BufferSource());
  }
  createBiquadFilter() {
    this.did('createBiquadFilter');
    return new Filter();
  }
  resume() {
    this.did('resume');
    if (this.faults.resume) return this.faults.resume(this);
    this.state = 'running';
    return Promise.resolve();
  }
  suspend() {
    this.did('suspend');
    this.state = 'suspended';
    return Promise.resolve();
  }
  close() {
    this.did('close');
    this.state = 'closed';
    return Promise.resolve();
  }
}

/** A browser for one test. `made` lists every context that the code under test has created. */
function studio(faults: Faults = {}) {
  const made: Context[] = [];
  class AudioContext extends Context {
    constructor() {
      super(faults);
      made.push(this);
    }
  }
  const host = { AudioContext } as unknown as AudioHost;
  return { made, host, sound: createSound(host), faults };
}

interface Heard {
  kind: 'tone' | 'noise';
  /** The wave of a tone, or the filter of noise. */
  shape: string;
  /** Hz at the start and at the end. */
  from: number;
  to: number;
  /** Seconds after the call, with the lead time taken off. */
  at: number;
  length: number;
  level: number;
}

/** To the microsecond. Adding zero turns −0 into 0. */
const round = (seconds: number) => Math.round(seconds * 1e6) / 1e6 + 0;

/** Seconds between a call and the start of its sound. Typed again here, not read from the code. */
const LEAD = 0.025;

/**
 * What one source will sound like at the speakers, or `null` when it cannot reach them. It fails
 * when the source is not wired and scheduled as section 6 says.
 */
function hear(context: Context, source: Source, calledAt: number): Heard | null {
  const isTone = source instanceof Oscillator;
  let node: Wire = source;
  let pitch: Param;
  let shape: string;
  if (source instanceof Oscillator) {
    pitch = source.frequency;
    shape = source.type;
  } else {
    const hiss = source as BufferSource;
    // One second of white noise, looped.
    expect(hiss.buffer).toBeInstanceOf(Tape);
    expect(hiss.buffer?.samples.length).toBe(context.sampleRate);
    expect(hiss.loop).toBe(true);
    expect(source.to).toHaveLength(1);
    const filter = source.to[0] as Filter;
    expect(filter).toBeInstanceOf(Filter);
    pitch = filter.frequency;
    shape = filter.type;
    node = filter;
  }

  expect(node.to).toHaveLength(1);
  const level = node.to[0] as Gain;
  expect(level).toBeInstanceOf(Gain);
  expect(level.to).toHaveLength(1);
  const master = level.to[0] as Gain;
  expect(master).toBeInstanceOf(Gain);
  // The master gain of section 6.
  expect(master.gain.value).toBe(0.5);
  expect(master.gain.steps).toEqual([]);
  if (master.to.length === 0) return null;
  expect(master.to).toEqual([context.destination]);

  // It starts once and stops once, and nothing moves outside that time.
  expect(source.starts).toHaveLength(1);
  expect(source.stops).toHaveLength(1);
  const [start] = source.starts[0] as [number];
  const [end] = source.stops[0] as [number];
  // The browser has often made more sound than `currentTime` says. Nothing may start in that past.
  expect(start).toBeGreaterThanOrEqual(calledAt + LEAD);
  expect(source.starts[0]).toEqual([start]);
  expect(source.stops[0]).toEqual([end]);

  const [[, from], [, to]] = pitch.steps as [Step, Step];
  expect(pitch.steps).toEqual([
    ['set', from, start],
    ['ramp', to, end],
  ]);
  // The pitch and the level are right before the start too. See `slide` in the code.
  expect(pitch.value).toBe(from);
  // Every envelope falls exponentially to 0.0001.
  const [[, loudness]] = level.gain.steps as [Step];
  expect(level.gain.steps).toEqual([
    ['set', loudness, start],
    ['ramp', 0.0001, end],
  ]);
  expect(level.gain.value).toBe(loudness);

  return {
    kind: isTone ? 'tone' : 'noise',
    shape,
    from,
    to,
    at: round(start - calledAt - LEAD),
    length: round(end - start),
    level: loudness,
  };
}

/** Everything that the sources made from `first` on will sound like. */
function heard(context: Context, first = 0, calledAt = context.currentTime) {
  return context.sources.slice(first).map((source) => hear(context, source, calledAt));
}

const tone = (
  shape: string,
  from: number,
  to: number,
  length: number,
  level: number,
  at = 0,
): Heard => ({ kind: 'tone', shape, from, to, at, length, level });

const noise = (shape: string, from: number, to: number, length: number, level: number): Heard => ({
  kind: 'noise',
  shape,
  from,
  to,
  at: 0,
  length,
  level,
});

/** The table of section 6 of docs/design/SPEC.md, typed again here: lengths in seconds. */
const SPEC: Record<SoundName, Heard[]> = {
  // noise, lowpass 900 to 200 Hz, 90 ms, 0.5; sine 140 to 70 Hz, 90 ms, 0.3
  press: [noise('lowpass', 900, 200, 0.09, 0.5), tone('sine', 140, 70, 0.09, 0.3)],
  // noise, bandpass 3200 to 2600 Hz, 18 ms, 0.22
  print: [noise('bandpass', 3200, 2600, 0.018, 0.22)],
  // sine 523 Hz 120 ms, then 659 Hz 200 ms at +80 ms, 0.14
  match: [tone('sine', 523, 523, 0.12, 0.14), tone('sine', 659, 659, 0.2, 0.14, 0.08)],
  // noise, bandpass 700 to 4200 Hz, 240 ms, 0.5
  split: [noise('bandpass', 700, 4200, 0.24, 0.5)],
  // sine 110 to 45 Hz, 160 ms, 0.8; noise, lowpass 1400 to 300 Hz, 50 ms, 0.6
  stamp: [tone('sine', 110, 45, 0.16, 0.8), noise('lowpass', 1400, 300, 0.05, 0.6)],
  // triangle 784 Hz, 300 ms, 0.16
  shipped: [tone('triangle', 784, 784, 0.3, 0.16)],
  // saws 92 to 46 and 97 to 49 Hz, 1.1 s, 0.16
  incident: [tone('sawtooth', 92, 46, 1.1, 0.16), tone('sawtooth', 97, 49, 1.1, 0.16)],
  // sines 392, 494, 587 Hz, 120 ms apart, 600 ms, 0.12
  dawn: [
    tone('sine', 392, 392, 0.6, 0.12, 0),
    tone('sine', 494, 494, 0.6, 0.12, 0.12),
    tone('sine', 587, 587, 0.6, 0.12, 0.24),
  ],
};

const NAMES = Object.keys(SPEC) as SoundName[];

/** The sounds that cannot be made without each method of the context. */
const RECIPE_NEEDS = {
  createGain: NAMES,
  createOscillator: NAMES.filter((name) => SPEC[name].some((part) => part.kind === 'tone')),
  createBufferSource: NAMES.filter((name) => SPEC[name].some((part) => part.kind === 'noise')),
  createBiquadFilter: NAMES.filter((name) => SPEC[name].some((part) => part.kind === 'noise')),
};

/** Lets the promises that are already settled run their callbacks. */
const settle = () => new Promise((done) => setTimeout(done));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('before the player chooses sound', () => {
  it('does nothing when the file is loaded', async () => {
    const { made, host } = studio();
    vi.stubGlobal('AudioContext', host.AudioContext);
    vi.resetModules();

    const { sound } = await import('./index');

    expect(made).toEqual([]);
    expect(sound.isOn).toBe(false);
    for (const name of NAMES) sound.play(name);
    await settle();
    expect(made).toEqual([]);

    // The sound of the game finds the browser's own `AudioContext`, and only in the click.
    expect(sound.toggle()).toBe(true);
    expect(made).toHaveLength(1);
    sound.play('print');
    expect(heard(made[0] as Context)).toEqual(SPEC.print);
  });

  it('makes no context when a sound is asked for', async () => {
    const { made, sound } = studio();
    expect(sound.isOn).toBe(false);
    for (const name of NAMES) sound.play(name);
    await settle();
    expect(made).toEqual([]);
    expect(sound.isOn).toBe(false);
  });
});

describe('the switch', () => {
  it('makes the context in the call that turns sound on', () => {
    const { made, sound } = studio();
    expect(sound.toggle()).toBe(true);
    expect(sound.isOn).toBe(true);
    expect(made).toHaveLength(1);
    expect((made[0] as Context).calls).toContain('resume');
  });

  it('sets the master gain to 0.5 and sends it to the speakers', () => {
    const { made, sound } = studio();
    sound.toggle();
    const context = made[0] as Context;
    expect(context.gains).toHaveLength(1);
    const master = context.gains[0] as Gain;
    expect(master.gain.value).toBe(0.5);
    expect(master.to).toEqual([context.destination]);
  });

  it('makes one context, however often sound is turned on', () => {
    const { made, sound } = studio();
    for (let press = 1; press <= 9; press++) {
      expect(sound.toggle()).toBe(press % 2 === 1);
      expect(sound.isOn).toBe(press % 2 === 1);
    }
    expect(made).toHaveLength(1);
    expect((made[0] as Context).calls.filter((call) => call === 'createBuffer')).toHaveLength(1);
  });

  it('stops the context while sound is off, and starts it again', () => {
    const { made, sound } = studio();
    sound.toggle();
    const context = made[0] as Context;
    sound.toggle();
    expect(context.state).toBe('suspended');
    sound.toggle();
    expect(context.state).toBe('running');
    sound.play('shipped');
    expect(heard(context)).toEqual(SPEC.shipped);
  });

  it('does not let a sound that was cut off come back', () => {
    const { made, sound } = studio();
    sound.toggle();
    const context = made[0] as Context;
    sound.play('incident');
    expect(heard(context)).toEqual(SPEC.incident);

    sound.toggle();
    expect(heard(context)).toEqual([null, null]);
    sound.toggle();
    expect(heard(context)).toEqual([null, null]);

    sound.play('shipped');
    expect(heard(context)).toEqual([null, null, ...SPEC.shipped]);
  });

  it('keeps to one context, the master gain and silence while off, whatever is pressed', async () => {
    const steps = fc.array(fc.constantFrom<'toggle' | SoundName>('toggle', ...NAMES), {
      maxLength: 40,
    });
    await fc.assert(
      fc.asyncProperty(steps, async (pressed) => {
        const { made, sound } = studio();
        let isOn = false;
        let isMade = false;
        for (const step of pressed) {
          const context = made[0];
          const before = context?.sources.length ?? 0;
          if (context) context.currentTime += 0.25;
          if (step === 'toggle') {
            isOn = !isOn;
            isMade = true;
            expect(sound.toggle()).toBe(isOn);
          } else {
            sound.play(step);
            expect(context ? heard(context, before) : []).toEqual(isOn ? SPEC[step] : []);
          }
          expect(sound.isOn).toBe(isOn);
          expect(made).toHaveLength(isMade ? 1 : 0);
        }
      }),
    );
  });
});

describe('each sound of section 6', () => {
  it('has all eight names', () => {
    expect(NAMES).toEqual([
      'press',
      'print',
      'match',
      'split',
      'stamp',
      'shipped',
      'incident',
      'dawn',
    ]);
  });

  it.each(NAMES)('%s is scheduled as the table says', (name) => {
    const { made, sound } = studio();
    sound.toggle();
    const context = made[0] as Context;
    context.currentTime = 12.5;
    sound.play(name);
    expect(heard(context)).toEqual(SPEC[name]);
  });

  it.each(NAMES)('%s is the same sound every time', (name) => {
    const { made, sound } = studio();
    sound.toggle();
    const context = made[0] as Context;
    sound.play(name);
    const first = heard(context);
    const count = context.sources.length;

    context.currentTime = 3.75;
    sound.play(name);
    expect(heard(context, count)).toEqual(first);
    // Noise is always the start of the same buffer: `hear` saw that `start` got only a time.
    const buffers = context.sources.flatMap((source) =>
      source instanceof BufferSource ? [source.buffer] : [],
    );
    expect(new Set(buffers).size).toBeLessThanOrEqual(1);
  });

  it.each(NAMES)('%s stays under full scale', (name) => {
    const loudest = SPEC[name].reduce((sum, part) => sum + part.level, 0) * 0.5;
    expect(loudest).toBeLessThan(1);
  });

  it('uses the clock of the context for the start of every part', () => {
    const { made, sound } = studio();
    sound.toggle();
    const context = made[0] as Context;
    context.currentTime = 100;
    sound.play('dawn');
    // 25 ms after the clock, then 120 ms apart.
    const first = 100 + 0.025;
    expect(context.sources.map((source) => source.starts[0])).toEqual([
      [first],
      [first + 0.12],
      [first + 0.24],
    ]);
    expect(first).toBe(100.025);
  });

  it('does nothing for a name that is not a sound', () => {
    const { made, sound } = studio();
    sound.toggle();
    expect(() => sound.play('boom' as SoundName)).not.toThrow();
    expect(() => sound.play('constructor' as SoundName)).not.toThrow();
    expect((made[0] as Context).sources).toEqual([]);
  });
});

describe('the lead time', () => {
  /** Every time that one sound gives to the browser: its starts, its stops and its ramps. */
  const times = (source: Source) => {
    const wires: Wire[] = [];
    for (let wire: Wire | undefined = source; wire; wire = wire.to[0]) wires.push(wire);
    const params = wires.flatMap((wire) => [
      ...(wire instanceof Oscillator || wire instanceof Filter ? [wire.frequency] : []),
      ...(wire instanceof Gain ? [wire.gain] : []),
    ]);
    return params.flatMap((param) => param.steps.map(([, , time]) => time));
  };

  it.each(NAMES)('%s starts 25 ms after the clock, and no part before that', async (name) => {
    await fc.assert(
      fc.asyncProperty(fc.double({ min: 0, max: 86_400, noNaN: true }), async (clock) => {
        const { made, sound } = studio();
        sound.toggle();
        const context = made[0] as Context;
        context.currentTime = clock;
        sound.play(name);
        expect(context.sources).toHaveLength(SPEC[name].length);
        const starts = context.sources.map((source) => (source.starts[0] as [number])[0]);
        expect(Math.min(...starts)).toBe(clock + 0.025);
        for (const source of context.sources) {
          const [start] = source.starts[0] as [number];
          const [end] = source.stops[0] as [number];
          expect(start).toBeGreaterThanOrEqual(clock + 0.025);
          expect(end).toBeGreaterThan(start);
          // The envelope and the pitch move only while the part sounds.
          const moves = times(source);
          expect(moves).toHaveLength(4);
          for (const time of moves) {
            expect(time).toBeGreaterThanOrEqual(start);
            expect(time).toBeLessThanOrEqual(end);
          }
        }
      }),
    );
  });

  it('gives a waiting sound its lead from the moment the context runs', async () => {
    const begin: (() => void)[] = [];
    const { made, sound } = studio({
      state: 'suspended',
      resume: (context) =>
        new Promise<void>((done) => {
          begin.push(() => {
            context.state = 'running';
            done();
          });
        }),
    });
    sound.toggle();
    sound.play('print');
    const context = made[0] as Context;
    context.currentTime = 7;
    for (const start of begin) start();
    await settle();
    expect(context.sources.map((source) => source.starts[0])).toEqual([[7.025]]);
  });
});

describe('the same sound twice at one moment', () => {
  const playing = () => {
    const { made, sound } = studio();
    sound.toggle();
    const context = made[0] as Context;
    context.currentTime = 40;
    return { context, sound };
  };

  it.each(NAMES)('plays %s once, however often it is asked for', (name) => {
    const { context, sound } = playing();
    for (let index = 0; index < 30; index++) sound.play(name);
    expect(heard(context)).toEqual(SPEC[name]);
  });

  it('still plays different sounds at one moment', () => {
    const { context, sound } = playing();
    for (const name of [...NAMES, ...NAMES]) sound.play(name);
    expect(heard(context)).toEqual(NAMES.flatMap((name) => SPEC[name]));
  });

  it('drops a sound that comes less than 3 ms of the audio clock after its last start', () => {
    const { context, sound } = playing();
    sound.play('stamp');
    // One block of 128 frames at 44.1 kHz.
    context.currentTime = 40 + 128 / 44_100;
    sound.play('stamp');
    expect(context.sources).toHaveLength(2);

    // The window counts from the last sound that started, not from the last one asked for.
    context.currentTime = 40 + 256 / 44_100;
    sound.play('stamp');
    expect(context.sources).toHaveLength(4);
    expect(heard(context, 2)).toEqual(SPEC.stamp);
  });

  it('plays a sound again 4 ms later, and at the pace of the lanes', () => {
    const { context, sound } = playing();
    sound.play('print');
    context.currentTime = 40.004;
    sound.play('print');
    expect(context.sources).toHaveLength(2);
    // The lanes print at most once in 16 ms.
    for (let item = 1; item <= 26; item++) {
      context.currentTime = 41 + item * 0.016;
      sound.play('print');
      expect(heard(context, 1 + item)).toEqual(SPEC.print);
    }
    expect(context.sources).toHaveLength(28);
  });

  it('does not hold a sound back after the clock went backwards', () => {
    const { context, sound } = playing();
    sound.play('press');
    context.currentTime = 1;
    sound.play('press');
    expect(heard(context, 2)).toEqual(SPEC.press);
  });

  it('plays a sound again at once after sound was turned off and on', () => {
    // The first one was cut off, so the two cannot add up.
    const { context, sound } = playing();
    sound.play('stamp');
    sound.toggle();
    sound.toggle();
    sound.play('stamp');
    expect(heard(context)).toEqual([null, null, ...SPEC.stamp]);
  });

  it('does not count a sound that failed', () => {
    const { made, sound, faults } = studio();
    sound.toggle();
    const context = made[0] as Context;
    faults.broken = ['createBiquadFilter'];
    sound.play('stamp');
    faults.broken = [];
    sound.play('stamp');
    expect(heard(context, context.sources.length - 2)).toEqual(SPEC.stamp);
    expect(context.sources.flatMap((source) => source.starts)).toHaveLength(2);
  });
});

describe('the noise', () => {
  const noiseOf = () => {
    const { made, sound } = studio();
    sound.toggle();
    sound.play('print');
    const context = made[0] as Context;
    return (context.sources[0] as BufferSource).buffer as Tape;
  };

  it('is one second, one channel, at the rate of the context', () => {
    const buffer = noiseOf();
    expect(buffer.channels).toBe(1);
    expect(buffer.rate).toBe(8000);
    expect(buffer.samples).toHaveLength(8000);
  });

  it('is the same on every visit', () => {
    expect(noiseOf().samples).toEqual(noiseOf().samples);
  });

  it('is white noise between −1 and 1', () => {
    const { samples } = noiseOf();
    let sum = 0;
    let squares = 0;
    let lag = 0;
    for (const [index, sample] of samples.entries()) {
      sum += sample;
      squares += sample * sample;
      lag += sample * (samples[index + 1] ?? 0);
    }
    expect(Math.min(...samples)).toBeGreaterThanOrEqual(-1);
    expect(Math.max(...samples)).toBeLessThanOrEqual(1);
    const mean = sum / samples.length;
    const power = squares / samples.length;
    expect(Math.abs(mean)).toBeLessThan(0.03);
    // Even noise between −1 and 1 has a power of one third.
    expect(power).toBeGreaterThan(0.31);
    expect(power).toBeLessThan(0.36);
    // One sample says almost nothing about the next.
    expect(Math.abs(lag / samples.length / power)).toBeLessThan(0.05);
    expect(new Set(samples).size).toBeGreaterThan(7900);
  });
});

describe('sound off', () => {
  it('schedules nothing after it is turned off', async () => {
    const { made, sound } = studio();
    sound.toggle();
    sound.toggle();
    const context = made[0] as Context;
    const calls = context.calls.length;
    for (const name of NAMES) sound.play(name);
    await settle();
    expect(context.sources).toEqual([]);
    expect(context.calls).toHaveLength(calls);
  });
});

describe('a browser that cannot make sound', () => {
  it('stays off without Web Audio', async () => {
    const sound = createSound({});
    expect(sound.toggle()).toBe(false);
    expect(sound.isOn).toBe(false);
    expect(() => NAMES.forEach((name) => sound.play(name))).not.toThrow();
    expect(sound.toggle()).toBe(false);
    await settle();
  });

  it('stays off where the game has no window at all', () => {
    // Vitest runs this file in Node, which has no `AudioContext`.
    const sound = createSound();
    expect(sound.toggle()).toBe(false);
    expect(() => sound.play('press')).not.toThrow();
  });

  it('uses the old name of Safari', () => {
    const { made, host } = studio();
    const sound = createSound({ webkitAudioContext: host.AudioContext });
    expect(sound.toggle()).toBe(true);
    sound.play('match');
    expect(heard(made[0] as Context)).toEqual(SPEC.match);
  });

  it('stays off when the context cannot be made, and tries again at the next press', () => {
    let isBroken = true;
    const { made, sound } = studio({
      create() {
        if (isBroken) throw new Error('no audio device');
      },
    });
    expect(sound.toggle()).toBe(false);
    expect(sound.isOn).toBe(false);
    expect(() => sound.play('press')).not.toThrow();
    expect(made).toEqual([]);

    isBroken = false;
    expect(sound.toggle()).toBe(true);
    expect(made).toHaveLength(1);
    sound.play('press');
    expect(heard(made[0] as Context)).toEqual(SPEC.press);
  });

  it('closes a context that it cannot set up, and stays off', async () => {
    const { made, sound, faults } = studio({ broken: ['createBuffer'] });
    expect(sound.toggle()).toBe(false);
    expect(sound.isOn).toBe(false);
    expect(made).toHaveLength(1);
    expect((made[0] as Context).state).toBe('closed');
    expect(() => sound.play('split')).not.toThrow();
    expect((made[0] as Context).sources).toEqual([]);

    // At most one context is open at any time.
    faults.broken = [];
    expect(sound.toggle()).toBe(true);
    expect(made.map((context) => context.state)).toEqual(['closed', 'running']);
    await settle();
  });

  it('closes the context when the master gain cannot be made, and makes a new one next time', async () => {
    const { made, sound, faults } = studio({ broken: ['createGain'] });
    expect(sound.toggle()).toBe(false);
    expect(sound.isOn).toBe(false);
    // Nothing keeps running.
    expect(made.map((context) => context.state)).toEqual(['closed']);
    expect(() => sound.play('press')).not.toThrow();

    faults.broken = [];
    expect(sound.toggle()).toBe(true);
    expect(made.map((context) => context.state)).toEqual(['closed', 'running']);
    sound.play('press');
    expect(heard(made[1] as Context)).toEqual(SPEC.press);
    await settle();
  });

  it('makes a new context even when the broken one cannot be closed', async () => {
    const { made, sound, faults } = studio({ broken: ['createGain', 'close'] });
    expect(sound.toggle()).toBe(false);
    expect(sound.isOn).toBe(false);
    expect((made[0] as Context).calls).toContain('close');

    faults.broken = [];
    expect(sound.toggle()).toBe(true);
    expect(made).toHaveLength(2);
    sound.play('split');
    expect((made[0] as Context).sources).toEqual([]);
    expect(heard(made[1] as Context)).toEqual(SPEC.split);
    await settle();
  });

  it('closes the context when sound cannot be turned on again', async () => {
    const { made, sound, faults } = studio();
    sound.toggle();
    sound.toggle();
    faults.broken = ['createGain'];
    expect(sound.toggle()).toBe(false);
    expect(sound.isOn).toBe(false);
    expect(made.map((context) => context.state)).toEqual(['closed']);

    faults.broken = [];
    expect(sound.toggle()).toBe(true);
    expect(made.map((context) => context.state)).toEqual(['closed', 'running']);
    await settle();
  });

  it.each(['createGain', 'createOscillator', 'createBufferSource', 'createBiquadFilter'])(
    'does not throw when %s fails during a sound',
    async (method) => {
      const { made, sound, faults } = studio();
      sound.toggle();
      faults.broken = [method];
      expect(() => NAMES.forEach((name) => sound.play(name))).not.toThrow();
      await settle();
      expect(sound.isOn).toBe(true);

      faults.broken = [];
      const context = made[0] as Context;
      const count = context.sources.length;
      // A sound is never only a piece of itself: no part of a sound that failed has started, and
      // the sounds that do not need the broken method are whole.
      const failed = RECIPE_NEEDS[method as keyof typeof RECIPE_NEEDS];
      const whole = NAMES.filter((name) => !failed.includes(name));
      const started = context.sources.filter((source) => source.starts.length > 0);
      expect(started.map((source) => hear(context, source, context.currentTime))).toEqual(
        whole.flatMap((name) => SPEC[name]),
      );
      // A sound that did play is not played again at the same moment.
      context.currentTime += 1;
      sound.play('shipped');
      expect(heard(context, count)).toEqual(SPEC.shipped);
    },
  );

  it.each(['resume', 'suspend'])('does not throw when %s throws', async (method) => {
    const { sound } = studio({ broken: [method], state: 'suspended' });
    expect(() => {
      sound.toggle();
      sound.play('press');
      sound.toggle();
      sound.toggle();
      sound.play('stamp');
    }).not.toThrow();
    await settle();
  });

  it('does not mind a context that refuses to start', async () => {
    // Vitest fails the run when a refused promise is left alone.
    const { made, sound } = studio({
      state: 'suspended',
      resume: () => Promise.reject(new Error('not allowed')),
    });
    expect(sound.toggle()).toBe(true);
    for (const name of NAMES) sound.play(name);
    await settle();
    expect((made[0] as Context).sources).toEqual([]);
  });

  it('does not mind an old browser that gives no promise', async () => {
    const { made, sound } = studio({ state: 'suspended', resume: () => undefined });
    expect(() => {
      sound.toggle();
      sound.play('press');
      sound.toggle();
    }).not.toThrow();
    await settle();
    expect((made[0] as Context).sources).toEqual([]);
  });
});

describe('a context that is not running', () => {
  /** A context that starts only when the test says so. */
  const stuck = () => {
    const starts: (() => void)[] = [];
    const all = studio({
      state: 'suspended',
      resume: (context) =>
        new Promise<void>((done) => {
          starts.push(() => {
            context.state = 'running';
            done();
          });
        }),
    });
    const start = async () => {
      for (const begin of starts.splice(0)) begin();
      await settle();
    };
    return { ...all, start };
  };

  const asked = (context: Context) => context.calls.filter((call) => call === 'resume').length;

  it('schedules nothing on a clock that stands still, and has asked the context to start', async () => {
    const { made, sound } = stuck();
    sound.toggle();
    const context = made[0] as Context;
    // The switch has asked, and that call has no answer yet. `play` does not ask a second time.
    expect(asked(context)).toBe(1);
    sound.play('press');
    await settle();
    expect(context.sources).toEqual([]);
    expect(asked(context)).toBe(1);
  });

  it('asks once, however many sounds are asked for while the context starts', async () => {
    const { made, sound, start } = stuck();
    sound.toggle();
    const context = made[0] as Context;
    for (let index = 0; index < 10_000; index++) sound.play(NAMES[index % 8] as SoundName);
    await settle();
    expect(asked(context)).toBe(1);
    expect(context.sources).toEqual([]);
    await start();
    // 9,999 is `dawn`.
    expect(heard(context)).toEqual(SPEC.dawn);
    expect(asked(context)).toBe(1);
  });

  it('keeps a waiting sound when a name that is no sound comes after it', async () => {
    const { made, sound, start } = stuck();
    sound.toggle();
    sound.play('stamp');
    sound.play('nope' as SoundName);
    sound.play('constructor' as SoundName);
    sound.play(undefined as unknown as SoundName);
    await start();
    expect(heard(made[0] as Context)).toEqual(SPEC.stamp);
  });

  it('drops a sound asked for while the browser has stopped a context that ran', async () => {
    const { made, sound, start } = stuck();
    sound.toggle();
    await start();
    const context = made[0] as Context;
    sound.play('press');
    expect(heard(context)).toEqual(SPEC.press);
    expect(asked(context)).toBe(1);

    // A telephone call on a phone, for example.
    context.state = 'interrupted';
    context.currentTime = 5;
    for (let index = 0; index < 10_000; index++) sound.play('incident');
    await settle();
    expect(context.sources).toHaveLength(2);
    // One call asks the context to run again. The others see that it has no answer yet.
    expect(asked(context)).toBe(2);

    // Much later the context runs again. The old sound does not play then.
    context.currentTime = 600;
    await start();
    expect(context.state).toBe('running');
    expect(context.sources).toHaveLength(2);

    sound.play('shipped');
    expect(heard(context, 2)).toEqual(SPEC.shipped);
    expect(asked(context)).toBe(2);
  });

  it('drops a sound for a stopped context that has run, even when no sound played before', async () => {
    const { made, sound, start } = stuck();
    sound.toggle();
    await start();
    const context = made[0] as Context;
    context.state = 'suspended';
    sound.play('incident');
    await start();
    expect(context.sources).toEqual([]);
  });

  it('drops it too when the browser had not answered the switch yet', async () => {
    const answers: (() => void)[] = [];
    const { made, sound } = studio({
      resume: (context) =>
        new Promise<void>((done) => {
          answers.push(() => {
            context.state = 'running';
            done();
          });
        }),
    });
    sound.toggle();
    const context = made[0] as Context;
    // The context runs already, as in Chrome, so this sound plays at once.
    sound.play('press');
    expect(heard(context)).toEqual(SPEC.press);

    context.state = 'interrupted';
    sound.play('incident');
    for (const answer of answers.splice(0)) answer();
    await settle();
    expect(context.sources).toHaveLength(2);
  });

  it('lets a sound wait again after sound was turned off and on', async () => {
    const { made, sound, start } = stuck();
    sound.toggle();
    await start();
    sound.toggle();
    const context = made[0] as Context;
    expect(context.state).toBe('suspended');

    sound.toggle();
    sound.play('match');
    expect(context.sources).toEqual([]);
    await start();
    expect(heard(context)).toEqual(SPEC.match);
  });

  it('forgets the waiting sound when the browser refuses to start', async () => {
    const answers: { run(): void; refuse(): void }[] = [];
    const { made, sound } = studio({
      state: 'suspended',
      resume: (context) =>
        new Promise<void>((run, refuse) => {
          answers.push({
            run() {
              context.state = 'running';
              run();
            },
            refuse: () => refuse(new Error('not allowed')),
          });
        }),
    });
    sound.toggle();
    const context = made[0] as Context;
    sound.play('incident');
    answers.shift()?.refuse();
    await settle();

    // Later the browser starts the context by itself, stops it, and starts it when asked.
    context.state = 'running';
    sound.play('print');
    expect(heard(context)).toEqual(SPEC.print);
    context.state = 'interrupted';
    sound.play('stamp');
    answers.shift()?.run();
    await settle();
    expect(context.sources).toHaveLength(1);
  });

  it('keeps the sound waiting when the browser says yes but the context does not run', async () => {
    const answers: ((state: string) => void)[] = [];
    const { made, sound } = studio({
      state: 'suspended',
      resume: (context) =>
        new Promise<void>((done) => {
          answers.push((state) => {
            context.state = state;
            done();
          });
        }),
    });
    sound.toggle();
    const context = made[0] as Context;
    sound.play('press');
    answers.shift()?.('suspended');
    await settle();
    expect(context.sources).toEqual([]);

    // The next sound asks again, and plays when the context runs.
    sound.play('match');
    expect(answers).toHaveLength(1);
    answers.shift()?.('running');
    await settle();
    expect(heard(context)).toEqual(SPEC.match);
  });

  /** A context whose every call of `resume` waits until the test answers that one call. */
  const patient = (state: string) => {
    const answers: { run(): void; refuse(): void }[] = [];
    const all = studio({
      state,
      resume: (context) =>
        new Promise<void>((run, refuse) => {
          answers.push({
            run() {
              context.state = 'running';
              run();
            },
            refuse: () => refuse(new Error('not allowed')),
          });
        }),
    });
    return { ...all, answers };
  };

  it('asks again at each later press when the browser never answered, and then is heard', async () => {
    const { made, sound, answers } = patient('running');
    sound.toggle();
    const context = made[0] as Context;
    answers[0]?.run();
    await settle();
    sound.play('press');
    expect(heard(context)).toEqual(SPEC.press);

    // The browser stops the context. A sound from a timer asks first, outside a press, and the
    // browser never answers that call.
    context.state = 'interrupted';
    sound.play('print');
    await settle();
    expect(asked(context)).toBe(2);

    // Five presses, each in its own task. Each one asks once, whatever it plays.
    for (let press = 1; press <= 5; press++) {
      sound.play('press');
      sound.play('print');
      sound.play('print');
      expect(asked(context)).toBe(2 + press);
      await settle();
    }
    expect(sound.isOn).toBe(true);
    expect(context.sources).toHaveLength(2);

    // The browser answers the call of the last press, and no other. Nothing old plays.
    answers[6]?.run();
    await settle();
    expect(context.sources).toHaveLength(2);

    context.currentTime = 9;
    sound.play('press');
    expect(heard(context, 2)).toEqual(SPEC.press);
    expect(asked(context)).toBe(7);
  });

  it('starts at a later press when the switch was turned on outside a press', async () => {
    const { made, sound, answers } = patient('suspended');
    // The browser does not answer a call made outside a press.
    sound.toggle();
    sound.play('shipped');
    const context = made[0] as Context;
    await settle();
    expect(asked(context)).toBe(1);
    expect(context.sources).toEqual([]);

    // A press on Run: this call is answered. The last sound asked for plays, and only that one.
    sound.play('press');
    expect(asked(context)).toBe(2);
    answers[1]?.run();
    await settle();
    expect(context.state).toBe('running');
    expect(heard(context)).toEqual(SPEC.press);
  });

  it('asks at most once in a task, however many sounds are asked for', async () => {
    const { made, sound } = patient('suspended');
    sound.toggle();
    const context = made[0] as Context;
    // The call of the switch is in this task too.
    for (let index = 0; index < 10_000; index++) sound.play(NAMES[index % 8] as SoundName);
    expect(asked(context)).toBe(1);

    for (let task = 2; task <= 4; task++) {
      await settle();
      for (let index = 0; index < 10_000; index++) sound.play(NAMES[index % 8] as SoundName);
      expect(asked(context)).toBe(task);
    }
    // A task ends when the promise jobs after it run, not only at a timer.
    await Promise.resolve();
    sound.play('print');
    expect(asked(context)).toBe(5);
    expect(context.sources).toEqual([]);
  });

  it('keeps the waiting sound when one call is refused and another has no answer yet', async () => {
    const { made, sound, answers } = patient('suspended');
    sound.toggle();
    sound.play('match');
    await settle();
    sound.play('stamp');
    expect(answers).toHaveLength(2);

    answers[0]?.refuse();
    await settle();
    const context = made[0] as Context;
    expect(context.sources).toEqual([]);

    answers[1]?.run();
    await settle();
    expect(heard(context)).toEqual(SPEC.stamp);
  });

  it('forgets the waiting sound when every call is refused', async () => {
    const { made, sound, answers } = patient('suspended');
    sound.toggle();
    sound.play('match');
    await settle();
    sound.play('stamp');
    answers[1]?.refuse();
    answers[0]?.refuse();
    await settle();

    // The browser starts the context by itself. The old sound does not play then, or later.
    const context = made[0] as Context;
    context.state = 'running';
    sound.play('print');
    expect(heard(context)).toEqual(SPEC.print);
    context.state = 'interrupted';
    sound.play('split');
    answers[2]?.run();
    await settle();
    expect(context.sources).toHaveLength(1);
  });

  /** Values that typed code cannot pass. Making a property key of them throws. */
  const noNames = () =>
    [
      Object.create(null),
      {
        toString() {
          throw new Error('boom');
        },
      },
    ] as SoundName[];

  it('does not throw for a value that cannot be a name', () => {
    const off = studio().sound;
    for (const value of noNames()) expect(() => off.play(value)).not.toThrow();

    const { made, sound } = studio();
    sound.toggle();
    for (const value of noNames()) expect(() => sound.play(value)).not.toThrow();
    expect((made[0] as Context).sources).toEqual([]);
    sound.play('print');
    expect(heard(made[0] as Context)).toEqual(SPEC.print);
  });

  it('keeps the waiting sound when a value that cannot be a name comes after it', async () => {
    const { made, sound, start } = stuck();
    sound.toggle();
    sound.play('stamp');
    for (const value of noNames()) expect(() => sound.play(value)).not.toThrow();
    await start();
    expect(heard(made[0] as Context)).toEqual(SPEC.stamp);
  });

  it('asks again after the browser refused, one call at a time', async () => {
    const refusals: (() => void)[] = [];
    const { made, sound } = studio({
      state: 'suspended',
      resume: () => new Promise<void>((_, refuse) => refusals.push(() => refuse(new Error('no')))),
    });
    sound.toggle();
    const context = made[0] as Context;
    sound.play('press');
    sound.play('press');
    expect(asked(context)).toBe(1);

    for (const refuse of refusals.splice(0)) refuse();
    await settle();
    sound.play('press');
    sound.play('stamp');
    expect(asked(context)).toBe(2);
    for (const refuse of refusals.splice(0)) refuse();
    await settle();
    expect(context.sources).toEqual([]);
  });

  it('plays the last sound once the context runs, and not a pile of old ones', async () => {
    const { made, sound, start } = stuck();
    sound.toggle();
    const context = made[0] as Context;
    sound.play('press');
    sound.play('print');
    sound.play('print');
    sound.play('match');
    context.currentTime = 2;
    await start();
    expect(heard(context)).toEqual(SPEC.match);

    // From here on it is an ordinary context.
    sound.play('stamp');
    expect(heard(context, 2)).toEqual(SPEC.stamp);
    await start();
    expect(context.sources).toHaveLength(4);
  });

  it('plays a sound asked for in the same click that turned sound on', async () => {
    const { made, sound, start } = stuck();
    sound.toggle();
    sound.play('match');
    await start();
    expect(heard(made[0] as Context)).toEqual(SPEC.match);
  });

  it('drops the waiting sound when sound is turned off first', async () => {
    const { made, sound, start } = stuck();
    sound.toggle();
    sound.play('incident');
    sound.toggle();
    await start();
    expect((made[0] as Context).sources).toEqual([]);

    sound.toggle();
    await start();
    expect((made[0] as Context).sources).toEqual([]);
  });

  it('drops the waiting sound when sound is turned off and on again before it starts', async () => {
    const { made, sound, start } = stuck();
    sound.toggle();
    sound.play('incident');
    sound.toggle();
    sound.toggle();
    await start();
    expect(sound.isOn).toBe(true);
    expect((made[0] as Context).sources).toEqual([]);
  });

  it('plays nothing when the context was closed', async () => {
    const { made, sound } = studio({
      state: 'closed',
      resume: () => Promise.reject(new Error('closed')),
    });
    sound.toggle();
    sound.play('dawn');
    await settle();
    expect((made[0] as Context).sources).toEqual([]);
  });

  it('counts sound as off when the context is closed, and makes a new one at the next press', async () => {
    const { made, sound } = studio();
    sound.toggle();
    const old = made[0] as Context;
    sound.play('press');
    expect(sound.isOn).toBe(true);

    old.state = 'closed';
    expect(sound.isOn).toBe(false);
    sound.play('stamp');
    await settle();
    expect(old.sources).toHaveLength(2);
    const calls = old.calls.length;

    // The press asks for sound, because sound is off.
    expect(sound.toggle()).toBe(true);
    expect(sound.isOn).toBe(true);
    expect(made).toHaveLength(2);
    const fresh = made[1] as Context;
    expect(fresh.state).toBe('running');
    expect((fresh.gains[0] as Gain).gain.value).toBe(0.5);
    // The old context is left alone, and the old clock does not hold a sound back.
    expect(old.calls).toHaveLength(calls);
    sound.play('press');
    expect(heard(fresh)).toEqual(SPEC.press);

    expect(sound.toggle()).toBe(false);
    expect(fresh.state).toBe('suspended');
    await settle();
  });
});
