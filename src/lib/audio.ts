/**
 * Sound via the Web Audio API: feedback beeps and Morse tones (synthesized),
 * animal sounds from recordings in public/sounds/animals (sources in
 * public/sounds/animals/SOURCES.md).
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

/* ---------- Animal sounds (recordings) ---------- */

export type AnimalSound =
  | 'dog' | 'cat' | 'cow' | 'sheep' | 'duck' | 'owl' | 'bee' | 'donkey' | 'horse' | 'pig' | 'elephant' | 'bird' | 'turkey';

/** Length of each recording in ms (public/sounds/animals/<id>.mp3) */
export const ANIMAL_LENGTH: Record<AnimalSound, number> = {
  bee: 2040, bird: 2350, cat: 1100, cow: 2590, dog: 1230, donkey: 4830, duck: 1490, elephant: 1100, horse: 1700,
  owl: 1230, pig: 710, sheep: 1200, turkey: 1150,
};

const loading = new Map<AnimalSound, Promise<AudioBuffer | null>>();

function load(ac: AudioContext, id: AnimalSound): Promise<AudioBuffer | null> {
  let p = loading.get(id);
  if (!p) {
    p = fetch(`./sounds/animals/${id}.mp3`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.statusText))))
      .then((data) => ac.decodeAudioData(data))
      .catch(() => {
        loading.delete(id); // try again next time
        return null;
      });
    loading.set(id, p);
  }
  return p;
}

/** Loads all recordings (call when an animal game starts). */
export function preloadAnimals() {
  const ac = audio();
  if (!ac) return;
  for (const id of Object.keys(ANIMAL_LENGTH) as AnimalSound[]) load(ac, id);
}

/**
 * Plays an animal recording. Returns a function that cancels the sound if it
 * has not started yet (still loading).
 */
export function playAnimal(id: AnimalSound): () => void {
  const ac = audio();
  let cancelled = false;
  if (ac) {
    load(ac, id).then((buffer) => {
      if (!buffer || cancelled) return;
      const src = ac.createBufferSource();
      src.buffer = buffer;
      src.connect(out(ac));
      src.start();
    });
  }
  return () => {
    cancelled = true;
  };
}
