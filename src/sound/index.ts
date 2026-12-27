import { RECIPES, type SoundName } from './recipes';

export type { SoundName };

/** Where the browser keeps `AudioContext`: `globalThis` in the game, a fake in the tests. */
export interface AudioHost {
  AudioContext?: (new () => AudioContext) | undefined;
  /** Safari before 14.1. */
  webkitAudioContext?: (new () => AudioContext) | undefined;
}

export interface Sound {
  /** Whether the player has turned sound on. Always `false` where the browser cannot make sound. */
  readonly isOn: boolean;
  /**
   * Turns sound on or off, and gives the new state. Call it in the click itself: a browser lets a
   * page start sound only while the player presses something. `false` after a press that asked
   * for sound means that this browser cannot make any. Never throws.
   */
  toggle(): boolean;
  /**
   * Plays one sound, 25 ms from now. Does nothing while sound is off, or when the same sound
   * started less than 3 ms ago. Never throws.
   */
  play(name: SoundName): void;
}

const MASTER = 0.5;
/** Every sound falls to this. An exponential ramp cannot reach zero. */
const SILENT = 0.0001;
/**
 * Seconds between a call and the start of its sound. The browser makes sound in blocks of 128
 * frames, several at a time for one buffer of the sound card, and it has often made more than
 * `currentTime` says. A source scheduled at `currentTime` itself then starts late, but its
 * envelope does not wait for it: a `print` of 18 ms can be almost silent.
 *
 * Measured in Chrome at 44.1 kHz: up to 11.61 ms late (512 frames) with a buffer of 10 ms, and
 * never later than one buffer, rounded up to whole blocks. 25 ms is about twice that, and covers a
 * buffer of 1024 frames at 44.1 and 48 kHz (23.2 and 21.3 ms). It is a frame and a half of a
 * 60 Hz screen, so a press and its sound still come together. With a larger buffer than that, a
 * sound can still start softly.
 */
const LEAD = 0.025;
/**
 * A sound asked for again less than this many seconds of the audio clock after its last start is
 * dropped. Two calls in the same block of 128 frames (2.9 ms at 44.1 kHz) get the same start, and
 * the same samples add up exactly: three `stamp` sounds at once reach 1.15, above full scale.
 *
 * In wall time: the audio clock moves in steps of one buffer of the sound card, so the same sound
 * asked for again inside one buffer can be dropped. Measured in Chrome: with a buffer of 10 ms,
 * sounds 15 ms apart all play; with 20 ms, some that are 15 ms apart are dropped, and none that are
 * 19 ms apart. A dropped sound would have started at the same instant as the one before it. One
 * `print` every 80 ms always plays.
 */
const GAP = 0.003;

interface Rig {
  context: AudioContext;
  /** One second of white noise. */
  noise: AudioBuffer;
  /** When each sound last started, on the clock of the context. */
  last: Partial<Record<SoundName, number>>;
  /** Calls of `resume` that have not settled yet. */
  asking: number;
  /** Whether `resume` was called in the task that runs now. See `start`. */
  hasAsked: boolean;
  /** Whether the context has run since sound was last turned on. */
  hasRun: boolean;
}

function build(Context: new () => AudioContext): Rig {
  const context = new Context();
  try {
    const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = noise.getChannelData(0);
    // A fixed seed, so the noise is the same numbers on every machine and in every visit.
    let bits = 0x9e3779b9;
    for (let index = 0; index < samples.length; index++) {
      bits ^= bits << 13;
      bits ^= bits >>> 17;
      bits ^= bits << 5;
      samples[index] = (bits >>> 0) / 0x80000000 - 1;
    }
    return { context, noise, last: {}, asking: 0, hasAsked: false, hasRun: false };
  } catch (error) {
    quietly(() => context.close());
    throw error;
  }
}

/** Old Safari gives no promise here, and a refusal must not become an error on the page. */
function quietly(act: () => Promise<void> | void) {
  try {
    act()?.catch(() => {});
  } catch {
    // Sound is an extra. The game goes on without it.
  }
}

/**
 * Moves a value from `from` at `start` to `to` at `end`. The value is `from` before the start too:
 * a sound seldom starts at the edge of a block of 128 frames, and Chrome plays an oscillator that
 * starts inside a block at the frequency of the start of that block, for the rest of the block.
 * Without this, each note would begin with 1 or 2 ms at 440 Hz, the frequency of a new oscillator.
 */
function slide(param: AudioParam, from: number, to: number, start: number, end: number) {
  param.value = from;
  param.setValueAtTime(from, start);
  param.exponentialRampToValueAtTime(to, end);
}

/**
 * The sounds of one page. Nothing is made, and no `AudioContext` exists, before the first
 * `toggle`. The game uses `sound` below; the tests make their own with a fake host.
 */
export function createSound(host: AudioHost = globalThis): Sound {
  let rig: Rig | undefined;
  /** The master gain. It exists only while sound is on. */
  let out: GainNode | undefined;
  /** The last sound asked for while the context was starting. */
  let waiting: SoundName | undefined;

  /** A closed context can never make sound again, so sound is off, whatever was chosen. */
  const isOn = () => out !== undefined && rig?.context.state !== 'closed';

  function schedule(from: Rig, name: SoundName) {
    if (!out) return;
    const { context, noise } = from;
    const now = context.currentTime + LEAD;
    const last = from.last[name];
    if (last !== undefined && Math.abs(now - last) < GAP) return;

    const sources: [AudioScheduledSourceNode, start: number, end: number][] = [];
    for (const part of RECIPES[name]) {
      const start = now + part.at;
      const end = start + part.length;
      const level = context.createGain();
      slide(level.gain, part.level, SILENT, start, end);
      level.connect(out);

      if ('wave' in part) {
        const oscillator = context.createOscillator();
        oscillator.type = part.wave;
        slide(oscillator.frequency, part.from, part.to, start, end);
        oscillator.connect(level);
        sources.push([oscillator, start, end]);
      } else {
        const hiss = context.createBufferSource();
        hiss.buffer = noise;
        hiss.loop = true;
        const filter = context.createBiquadFilter();
        filter.type = part.filter;
        slide(filter.frequency, part.from, part.to, start, end);
        hiss.connect(filter);
        filter.connect(level);
        sources.push([hiss, start, end]);
      }
    }
    // Nothing starts before every part is ready, so a sound is never only a piece of itself.
    for (const [source, start, end] of sources) {
      source.start(start);
      source.stop(end);
    }
    from.last[name] = now;
  }

  /**
   * Asks the context to run, and plays the waiting sound when it does. `play` asks at most once in
   * a task, however many sounds it gets. A task here is the code that runs without a pause, such
   * as the handler of one click or of one timer: it ends when the promise jobs after it run. An
   * earlier call that has no answer does not stop a new one, because a browser can leave a call
   * made outside a press with no answer for ever, and only a call made in a press starts sound.
   */
  function start(from: Rig) {
    const settle = (isRunning: boolean) => () => {
      from.asking--;
      if (from !== rig) return;
      if (!isRunning) {
        // Another call may still be waiting for an answer, and the sound with it.
        if (from.asking === 0) waiting = undefined;
        return;
      }
      if (from.context.state !== 'running') return;
      from.hasRun = true;
      const name = waiting;
      waiting = undefined;
      try {
        if (name) schedule(from, name);
      } catch {
        // As in `play`.
      }
    };
    from.asking++;
    from.hasAsked = true;
    Promise.resolve().then(() => {
      from.hasAsked = false;
    });
    try {
      from.context.resume().then(settle(true), settle(false));
    } catch {
      // Old Safari gives no promise.
      from.asking--;
      if (from.asking === 0) waiting = undefined;
    }
  }

  return {
    get isOn() {
      return isOn();
    },

    toggle() {
      if (out && isOn()) {
        // Without its master gain, a sound that is still playing cannot come back later.
        const old = out;
        out = undefined;
        waiting = undefined;
        quietly(() => old.disconnect());
        quietly(() => rig?.context.suspend());
        return false;
      }
      try {
        // A context that something closed is of no use. This press makes a new one.
        if (rig?.context.state === 'closed') {
          rig = undefined;
          out = undefined;
          waiting = undefined;
        }
        if (!rig) {
          const Context = host.AudioContext ?? host.webkitAudioContext;
          if (!Context) return false;
          rig = build(Context);
        }
        const { context } = rig;
        const master = context.createGain();
        master.gain.value = MASTER;
        master.connect(context.destination);
        out = master;
        // The sounds from before are cut off, so none of them can add to a new one.
        rig.last = {};
        rig.hasRun = false;
        start(rig);
        return true;
      } catch {
        // A context that cannot be set up must not go on running. The next press makes a new one.
        const broken = rig;
        rig = undefined;
        out = undefined;
        if (broken) quietly(() => broken.context.close());
        return false;
      }
    },

    play(name) {
      try {
        // A value that cannot be a name can throw here, so this is inside the `try` as well.
        // `Object.hasOwn` is missing in Safari before 15.4.
        if (!rig || !isOn() || !Object.prototype.hasOwnProperty.call(RECIPES, name)) return;
        const here = rig;
        if (here.context.state === 'running') {
          here.hasRun = true;
          schedule(here, name);
          return;
        }
        // The clock of a context that is not running stands still, so sounds scheduled now would
        // all play at once later. While the context starts, the last sound waits for it. When the
        // browser has stopped a context that ran, the sound is dropped: it could be minutes old
        // when the context runs again.
        if (!here.hasRun) waiting = name;
        if (!here.hasAsked) start(here);
      } catch {
        // Sound is an extra. The game goes on without it. A waiting sound stays: `start` forgets
        // it when the browser refuses.
      }
    },
  };
}

/** The sound of the game. Loading this file makes no sound and no `AudioContext`. */
export const sound: Sound = /* @__PURE__ */ createSound();
