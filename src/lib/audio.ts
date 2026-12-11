/**
 * Sound via the Web Audio API: feedback beeps and Morse tones (synthesized),
 * animal sounds from recordings in public/sounds/animals (sources in
 * public/sounds/animals/SOURCES.md), synthesized where no recording exists.
 */
let ctx: AudioContext | null = null;

export function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** Call on the first user gesture so sounds can play later. */
export function unlockAudio() {
  audio();
}

/** All sounds go through this gain node, so they can be stopped at once. */
let bus: GainNode | null = null;
function out(ac: AudioContext): GainNode {
  if (!bus || bus.context !== ac) {
    bus = ac.createGain();
    bus.gain.value = 0.8;
    bus.connect(ac.destination);
  }
  return bus;
}

/** Stops every running sound (e.g. on pause or when the round ends). */
export function stopAllSounds() {
  const ac = ctx;
  if (!ac || !bus) return;
  bus.disconnect();
  bus = null;
}

interface ToneOpts {
  freq: number;
  start: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  /** Frequency at the end (glide) */
  toFreq?: number;
  attack?: number;
  release?: number;
}

function tone(ac: AudioContext, o: ToneOpts) {
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = o.type ?? 'sine';
  const t0 = ac.currentTime + o.start;
  osc.frequency.setValueAtTime(o.freq, t0);
  if (o.toFreq) osc.frequency.exponentialRampToValueAtTime(o.toFreq, t0 + o.dur);
  const peak = o.gain ?? 0.3;
  const a = o.attack ?? 0.01;
  const r = o.release ?? 0.03;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + a);
  g.gain.setValueAtTime(peak, t0 + Math.max(a, o.dur - r));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
  osc.connect(g).connect(out(ac));
  osc.start(t0);
  osc.stop(t0 + o.dur + 0.05);
}

/** Short feedback sound: rising for correct, low buzz for wrong. */
export function feedbackBeep(correct: boolean) {
  const ac = audio();
  if (!ac) return;
  if (correct) {
    tone(ac, { freq: 660, start: 0, dur: 0.09, gain: 0.25 });
    tone(ac, { freq: 990, start: 0.08, dur: 0.14, gain: 0.25 });
  } else {
    tone(ac, { freq: 180, start: 0, dur: 0.25, type: 'square', gain: 0.12 });
  }
}

/* ---------- Morse ---------- */

export const MORSE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---',
  K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-',
  U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
};

/** Timing of a Morse code: [start, duration] of every element in ms. */
export function morseTiming(code: string, unitMs: number): { parts: [number, number][]; total: number } {
  const parts: [number, number][] = [];
  let t = 0;
  for (const c of code) {
    const d = c === '-' ? 3 * unitMs : unitMs;
    parts.push([t, d]);
    t += d + unitMs;
  }
  return { parts, total: t - unitMs };
}

export function playMorse(code: string, unitMs: number) {
  const ac = audio();
  if (!ac) return;
  for (const [start, dur] of morseTiming(code, unitMs).parts) {
    tone(ac, { freq: 700, start: start / 1000, dur: dur / 1000, gain: 0.3, attack: 0.005, release: 0.01 });
  }
}

/** Vibration pattern for navigator.vibrate: [on, off, on, ...] */
export function morseVibration(code: string, unitMs: number): number[] {
  const pattern: number[] = [];
  for (const c of code) pattern.push(c === '-' ? 3 * unitMs : unitMs, unitMs);
  pattern.pop();
  return pattern;
}

/* ---------- Animal sounds (synthesized) ---------- */

function noise(ac: AudioContext, start: number, dur: number, filterFreq: number, gain: number, q = 1) {
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = filterFreq;
  f.Q.value = q;
  const g = ac.createGain();
  const t0 = ac.currentTime + start;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(out(ac));
  src.start(t0);
}

/** A voiced sound with vibrato and a formant filter (for moo, baa, meow, ...). */
function voice(
  ac: AudioContext,
  o: { start: number; dur: number; f0: number; f1: number; formant: number; formant2?: number; vibrato?: number; vibDepth?: number; gain?: number; type?: OscillatorType },
) {
  const t0 = ac.currentTime + o.start;
  const osc = ac.createOscillator();
  osc.type = o.type ?? 'sawtooth';
  osc.frequency.setValueAtTime(o.f0, t0);
  osc.frequency.linearRampToValueAtTime(o.f1, t0 + o.dur);
  if (o.vibrato) {
    const lfo = ac.createOscillator();
    const lg = ac.createGain();
    lfo.frequency.value = o.vibrato;
    lg.gain.value = o.vibDepth ?? 10;
    lfo.connect(lg).connect(osc.frequency);
    lfo.start(t0);
    lfo.stop(t0 + o.dur + 0.05);
  }
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(o.formant, t0);
  f.frequency.linearRampToValueAtTime(o.formant2 ?? o.formant, t0 + o.dur);
  f.Q.value = 2;
  const g = ac.createGain();
  const peak = o.gain ?? 0.5;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.04);
  g.gain.setValueAtTime(peak, t0 + o.dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
  osc.connect(f).connect(g).connect(out(ac));
  osc.start(t0);
  osc.stop(t0 + o.dur + 0.05);
}

export type AnimalSound =
  | 'dog' | 'cat' | 'cow' | 'sheep' | 'goat' | 'duck' | 'owl' | 'bee' | 'donkey' | 'horse'
  | 'pig' | 'elephant' | 'bird' | 'turkey' | 'cricket' | 'seal';

/** Animals with a recording, and its length in ms */
const RECORDED: Partial<Record<AnimalSound, number>> = {
  bee: 2040, bird: 2350, cat: 1100, cow: 2590, dog: 1230, duck: 1490, elephant: 1100, horse: 1700, owl: 1230, pig: 710,
  sheep: 1200,
};
const buffers = new Map<AnimalSound, AudioBuffer>();
let preloading = false;

/** Loads the recordings (call when an animal game starts). */
export function preloadAnimals() {
  const ac = audio();
  if (!ac || preloading) return;
  preloading = true;
  for (const id of Object.keys(RECORDED) as AnimalSound[]) {
    fetch(`./sounds/animals/${id}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.statusText))))
      .then((data) => ac.decodeAudioData(data))
      .then((b) => buffers.set(id, b))
      .catch(() => {});
  }
}

/** Plays an animal sound (recording, or synthesized as fallback); returns its length in ms. */
export function playAnimal(id: AnimalSound): number {
  const ac = audio();
  const len = ANIMAL_LENGTH[id];
  if (!ac) return len;
  const buffer = buffers.get(id);
  if (buffer) {
    const src = ac.createBufferSource();
    src.buffer = buffer;
    src.connect(out(ac));
    src.start();
    return len;
  }
  switch (id) {
    case 'dog':
      for (const s of [0, 0.35]) {
        voice(ac, { start: s, dur: 0.18, f0: 420, f1: 250, formant: 900, gain: 0.7 });
        noise(ac, s, 0.12, 1200, 0.3);
      }
      break;
    case 'cat':
      voice(ac, { start: 0, dur: 0.75, f0: 500, f1: 420, formant: 900, formant2: 1500, vibrato: 6, vibDepth: 12, gain: 0.5 });
      break;
    case 'cow':
      voice(ac, { start: 0, dur: 1.4, f0: 110, f1: 95, formant: 400, formant2: 700, vibrato: 4, vibDepth: 3, gain: 0.8 });
      break;
    case 'sheep':
      voice(ac, { start: 0, dur: 0.9, f0: 300, f1: 280, formant: 1100, vibrato: 11, vibDepth: 35, gain: 0.5 });
      break;
    case 'goat':
      voice(ac, { start: 0, dur: 0.7, f0: 420, f1: 380, formant: 1400, vibrato: 14, vibDepth: 60, gain: 0.45 });
      break;
    case 'duck':
      for (const s of [0, 0.3, 0.6]) voice(ac, { start: s, dur: 0.2, f0: 300, f1: 240, formant: 1500, type: 'square', gain: 0.3 });
      break;
    case 'owl':
      tone(ac, { freq: 380, toFreq: 360, start: 0, dur: 0.35, gain: 0.4, attack: 0.08, release: 0.15 });
      tone(ac, { freq: 400, toFreq: 340, start: 0.55, dur: 0.6, gain: 0.4, attack: 0.08, release: 0.25 });
      break;
    case 'bee':
      voice(ac, { start: 0, dur: 1.4, f0: 220, f1: 240, formant: 700, vibrato: 3, vibDepth: 15, gain: 0.35 });
      break;
    case 'donkey':
      voice(ac, { start: 0, dur: 0.45, f0: 600, f1: 700, formant: 1600, gain: 0.45 });
      voice(ac, { start: 0.45, dur: 0.6, f0: 180, f1: 150, formant: 600, gain: 0.6 });
      voice(ac, { start: 1.1, dur: 0.45, f0: 600, f1: 700, formant: 1600, gain: 0.45 });
      voice(ac, { start: 1.55, dur: 0.6, f0: 180, f1: 150, formant: 600, gain: 0.6 });
      break;
    case 'horse':
      voice(ac, { start: 0, dur: 1.3, f0: 900, f1: 350, formant: 1600, formant2: 800, vibrato: 18, vibDepth: 80, gain: 0.4 });
      noise(ac, 1.3, 0.4, 500, 0.2);
      break;
    case 'pig':
      for (const s of [0, 0.25, 0.5]) {
        voice(ac, { start: s, dur: 0.18, f0: 140, f1: 120, formant: 500, vibrato: 35, vibDepth: 30, gain: 0.6 });
        noise(ac, s, 0.15, 400, 0.25, 3);
      }
      break;
    case 'elephant':
      voice(ac, { start: 0, dur: 1.2, f0: 500, f1: 700, formant: 1200, formant2: 2000, vibrato: 7, vibDepth: 40, gain: 0.5, type: 'square' });
      break;
    case 'bird':
      for (let i = 0; i < 5; i++) tone(ac, { freq: 2500, toFreq: 4200, start: i * 0.14, dur: 0.09, gain: 0.2 });
      break;
    case 'turkey':
      for (let i = 0; i < 8; i++) voice(ac, { start: i * 0.09, dur: 0.08, f0: 700, f1: 500, formant: 1500, gain: 0.35 });
      break;
    case 'cricket':
      for (let k = 0; k < 3; k++)
        for (let i = 0; i < 4; i++) tone(ac, { freq: 4800, start: k * 0.45 + i * 0.04, dur: 0.025, gain: 0.15, attack: 0.003, release: 0.01 });
      break;
    case 'seal':
      for (const s of [0, 0.4]) voice(ac, { start: s, dur: 0.3, f0: 450, f1: 300, formant: 800, type: 'square', gain: 0.4 });
      break;
  }
  return len;
}

/** Length per animal: the recording, or the synthesized sound (the longer one, as either may play) */
export const ANIMAL_LENGTH: Record<AnimalSound, number> = Object.fromEntries(
  Object.entries({
    dog: 600, cat: 800, cow: 1450, sheep: 950, goat: 750, duck: 850, owl: 1200, bee: 1450, donkey: 2200,
    horse: 1750, pig: 750, elephant: 1250, bird: 700, turkey: 800, cricket: 1100, seal: 750,
  }).map(([id, ms]) => [id, Math.max(ms, RECORDED[id as AnimalSound] ?? 0)]),
) as Record<AnimalSound, number>;
