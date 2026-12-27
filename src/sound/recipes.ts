/** The sounds of the table in section 6 of docs/design/SPEC.md. */
export type SoundName =
  'press' | 'print' | 'match' | 'split' | 'stamp' | 'shipped' | 'incident' | 'dawn';

interface Shape {
  /** Hz at the start and at the end. The pitch slides between them. */
  from: number;
  to: number;
  /** Seconds after the call. */
  at: number;
  /** Seconds. */
  length: number;
  /** Loudness at the start, before the master gain. It falls away over `length`. */
  level: number;
}

/** A note from an oscillator. */
export interface Tone extends Shape {
  wave: OscillatorType;
}

/** White noise through a filter. `from` and `to` move the filter. */
export interface Hiss extends Shape {
  filter: BiquadFilterType;
}

export type Part = Tone | Hiss;

const tone = (
  wave: OscillatorType,
  from: number,
  to: number,
  length: number,
  level: number,
  at = 0,
): Tone => ({ wave, from, to, at, length, level });

const hiss = (
  filter: BiquadFilterType,
  from: number,
  to: number,
  length: number,
  level: number,
): Hiss => ({ filter, from, to, at: 0, length, level });

/** The same numbers as the `Sound` object in docs/design/prototype.html, in the same order. */
export const RECIPES: Record<SoundName, readonly Part[]> = {
  press: [hiss('lowpass', 900, 200, 0.09, 0.5), tone('sine', 140, 70, 0.09, 0.3)],
  print: [hiss('bandpass', 3200, 2600, 0.018, 0.22)],
  match: [tone('sine', 523, 523, 0.12, 0.14), tone('sine', 659, 659, 0.2, 0.14, 0.08)],
  split: [hiss('bandpass', 700, 4200, 0.24, 0.5)],
  stamp: [tone('sine', 110, 45, 0.16, 0.8), hiss('lowpass', 1400, 300, 0.05, 0.6)],
  shipped: [tone('triangle', 784, 784, 0.3, 0.16)],
  incident: [tone('sawtooth', 92, 46, 1.1, 0.16), tone('sawtooth', 97, 49, 1.1, 0.16)],
  dawn: [392, 494, 587].map((pitch, index) => tone('sine', pitch, pitch, 0.6, 0.12, index * 0.12)),
};
