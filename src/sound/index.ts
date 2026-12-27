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
  /** Plays one sound now. Does nothing while sound is off. Never throws. */
  play(name: SoundName): void;
}

const MASTER = 0.5;
/** Every sound falls to this. An exponential ramp cannot reach zero. */
const SILENT = 0.0001;

interface Rig {
  context: AudioContext;
  /** One second of white noise. */
  noise: AudioBuffer;
}

function build(Context: new () => AudioContext): Rig {
  const context = new Context();
  try {
    const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = noise.getChannelData(0);
    // A fixed seed, so the noise is the same on every machine and in every visit.
    let bits = 0x9e3779b9;
    for (let index = 0; index < samples.length; index++) {
      bits ^= bits << 13;
      bits ^= bits >>> 17;
      bits ^= bits << 5;
      samples[index] = (bits >>> 0) / 0x80000000 - 1;
    }
    return { context, noise };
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
 * The sounds of one page. Nothing is made, and no `AudioContext` exists, before the first
 * `toggle`. The game uses `sound` below; the tests make their own with a fake host.
 */
export function createSound(host: AudioHost = globalThis): Sound {
  let rig: Rig | undefined;
  /** The master gain. It exists only while sound is on. */
  let out: GainNode | undefined;
  /** The last sound asked for while the context was not running yet. */
  let waiting: SoundName | undefined;

  function schedule(name: SoundName) {
    if (!rig || !out) return;
    const { context, noise } = rig;
    const now = context.currentTime;
    for (const part of RECIPES[name]) {
      const start = now + part.at;
      const end = start + part.length;
      const level = context.createGain();
      level.gain.setValueAtTime(part.level, start);
      level.gain.exponentialRampToValueAtTime(SILENT, end);
      level.connect(out);

      let source: AudioScheduledSourceNode;
      if ('wave' in part) {
        const oscillator = context.createOscillator();
        oscillator.type = part.wave;
        oscillator.frequency.setValueAtTime(part.from, start);
        oscillator.frequency.exponentialRampToValueAtTime(part.to, end);
        oscillator.connect(level);
        source = oscillator;
      } else {
        const hiss = context.createBufferSource();
        hiss.buffer = noise;
        hiss.loop = true;
        const filter = context.createBiquadFilter();
        filter.type = part.filter;
        filter.frequency.setValueAtTime(part.from, start);
        filter.frequency.exponentialRampToValueAtTime(part.to, end);
        hiss.connect(filter);
        filter.connect(level);
        source = hiss;
      }
      source.start(start);
      source.stop(end);
    }
  }

  function playWaiting() {
    const name = waiting;
    waiting = undefined;
    if (!name || rig?.context.state !== 'running') return;
    try {
      schedule(name);
    } catch {
      // As in `play`.
    }
  }

  return {
    get isOn() {
      return out !== undefined;
    },

    toggle() {
      if (out) {
        // Without its master gain, a sound that is still playing cannot come back later.
        const old = out;
        out = undefined;
        waiting = undefined;
        quietly(() => old.disconnect());
        quietly(() => rig?.context.suspend());
        return false;
      }
      try {
        const Context = host.AudioContext ?? host.webkitAudioContext;
        if (!Context) return false;
        rig ??= build(Context);
        const { context } = rig;
        const master = context.createGain();
        master.gain.value = MASTER;
        master.connect(context.destination);
        out = master;
        quietly(() => context.resume());
        return true;
      } catch {
        return false;
      }
    },

    play(name) {
      if (!rig || !out) return;
      const { context } = rig;
      try {
        if (context.state === 'running') {
          schedule(name);
          return;
        }
        // The context is still starting, or the browser has stopped it. Its clock stands still,
        // so sounds scheduled now would all play at once later. Keep only the last one.
        waiting = name;
        context.resume().then(playWaiting, () => {
          waiting = undefined;
        });
      } catch {
        // Sound is an extra. The game goes on without it.
        waiting = undefined;
      }
    },
  };
}

/** The sound of the game. Loading this file makes no sound and no `AudioContext`. */
export const sound: Sound = /* @__PURE__ */ createSound();
