import { recall, remember } from './storage';

/** Small synthesised clicks and chimes. Off until the player turns them on; nothing is downloaded. */
let enabled = recall('sound') === true;
let audio: AudioContext | null = null;

export const soundOn = (): boolean => enabled;

const context = (): AudioContext | null => {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
    return audio;
  } catch {
    return null;
  }
};

const tone = (freq: number, seconds: number, { type = 'sine', gain = 0.06, delay = 0 }: { type?: OscillatorType; gain?: number; delay?: number } = {}) => {
  const ctx = context();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
};

export const setSound = (on: boolean): void => {
  enabled = on;
  remember('sound', on);
  if (on) tone(660, 0.12);
};

const play = (fn: () => void) => {
  if (enabled) fn();
};

export const sfx = {
  pick: () => play(() => tone(520, 0.07, { type: 'triangle', gain: 0.04 })),
  tick: () => play(() => tone(1100, 0.03, { type: 'square', gain: 0.012 })),
  lock: () => play(() => { tone(300, 0.09, { type: 'triangle' }); tone(210, 0.12, { type: 'triangle', delay: 0.07 }); }),
  unlock: () => play(() => tone(420, 0.1, { type: 'triangle' })),
  close: () => play(() => { tone(523, 0.14); tone(659, 0.16, { delay: 0.09 }); }),
  win: () => play(() => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, { gain: 0.06, delay: i * 0.1 }))),
};
