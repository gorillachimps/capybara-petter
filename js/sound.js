// Everything you hear is made from scratch: a pat on fur, a yuzu dropping into the bath, and a purr that
// follows how content the capybara is.

import { STORE } from './config.js';
import { load, save } from './storage.js';

let context;
let fuzz; // a second of soft noise
let rumble; // the purr's volume, once it exists
export let soundOn = load(STORE.sound) !== 'off';

export function toggleSound() {
  soundOn = !soundOn;
  save(STORE.sound, soundOn ? 'on' : 'off');
  if (!soundOn) purr(0);
  return soundOn;
}

/** Browsers only allow sound from a tap, so call this in one if the sound itself comes later. False if there is none. */
export function prime() {
  try {
    context ??= new AudioContext();
    context.resume().catch(() => {});
    return true;
  } catch {
    return false; // some hardened browsers have no Web Audio
  }
}

function noise() {
  if (!fuzz) {
    fuzz = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = fuzz.getChannelData(0);
    let last = 0;
    for (let i = 0; i < samples.length; i++) {
      last = (last + 0.09 * (Math.random() * 2 - 1)) / 1.045;
      samples[i] = last * 4;
    }
  }
  return new AudioBufferSourceNode(context, { buffer: fuzz, loop: true });
}

/** A hand landing on thick fur. */
export function pat(strength = 0.6) {
  if (!soundOn || !prime()) return;
  const at = context.currentTime;
  const hand = noise();
  const level = new GainNode(context, { gain: 0 });
  level.gain.setValueAtTime(0, at);
  level.gain.linearRampToValueAtTime(0.7 * strength, at + 0.012);
  level.gain.exponentialRampToValueAtTime(0.001, at + 0.17);
  hand.connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: 420 })).connect(level).connect(context.destination);
  hand.start(at);
  hand.stop(at + 0.2);
}

/** Something round meeting water, delay seconds from now. */
export function plop(delay = 0, pitch = 1) {
  if (!soundOn || context?.state !== 'running') return;
  const at = context.currentTime + delay;
  const drop = new OscillatorNode(context, { type: 'sine', frequency: 300 * pitch });
  const level = new GainNode(context, { gain: 0 });
  drop.frequency.setValueAtTime(300 * pitch, at);
  drop.frequency.exponentialRampToValueAtTime(980 * pitch, at + 0.09);
  level.gain.setValueAtTime(0.0001, at);
  level.gain.exponentialRampToValueAtTime(0.32, at + 0.015);
  level.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
  drop.connect(level).connect(context.destination);
  drop.start(at);
  drop.stop(at + 0.18);
}

/** How loudly to purr, 0 to 1. Only ever starts once the page has been tapped. */
export function purr(level) {
  if (!rumble) {
    if (!level || !soundOn || context?.state !== 'running') return;
    rumble = new GainNode(context, { gain: 0 });
    const flutter = new GainNode(context, { gain: 0.5 });
    const throat = new OscillatorNode(context, { type: 'triangle', frequency: 23 }); // opens and closes 23 times a second
    throat.connect(new GainNode(context, { gain: 0.5 })).connect(flutter.gain);
    throat.start();
    const breath = noise();
    breath.connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: 260 })).connect(flutter).connect(rumble).connect(context.destination);
    breath.start();
  }
  rumble.gain.setTargetAtTime(soundOn ? level * 0.5 : 0, context.currentTime, 0.12);
}
