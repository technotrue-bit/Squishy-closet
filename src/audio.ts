// Every sound is made in the browser: rubbery squeaks, boings, purrs, giggles,
// little thuds and sparkly chimes, plus bath-time water and a friendly ghostly
// "ooOOoo" for Halloween. No recordings, no voices.

import { haptic, inApp } from "./native";
import { flag } from "./flags";
import { allowVoice, panBucket, PAN_STEPS, vary } from "./voices";
import { beatsPerLoop, bpmFor, melody, type MusicMood } from "./music";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;
let noiseBuf: AudioBuffer | null = null;

let level = 1;
let musicLevel = 1;

export function setSound(on: boolean): void {
  enabled = on;
  if (master) master.gain.value = on ? 0.8 * level : 0;
}

/** Sound and music loudness from Settings, 0..1. */
export function setVolume(sounds: number, music: number): void {
  level = Math.min(1, Math.max(0, sounds));
  musicLevel = Math.min(1, Math.max(0, music));
  if (master) master.gain.value = enabled ? 0.8 * level : 0;
  if (song && ctx) song.gain.gain.setTargetAtTime(0.09 * musicLevel + 0.0001, ctx.currentTime, 0.1);
}

/** Call from a touch handler: phone browsers only start audio after a touch. */
export function unlockAudio(): void {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = enabled ? 0.8 * level : 0;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp);
    comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  // "interrupted" is iPhone's word for audio stopped by a call, an alarm or leaving the app.
  const wake = () => {
    if (!bed && bedWant) setAmbience(bedWant);
    if (!song && songWant) setMusic(songWant);
  };
  if (ctx.state !== "running" && ctx.state !== "closed") void ctx.resume().then(wake);
  else wake();
}

// In the app, sounds stop the moment it goes to the background and come back when it returns, so nothing keeps
// squeaking from the home screen or over a phone call.
if (inApp()) {
  document.addEventListener("visibilitychange", () => {
    if (!ctx || ctx.state === "closed") return;
    if (document.hidden) void ctx.suspend().catch(() => {});
    else void ctx.resume().catch(() => {});
  });
}

function ready(): AudioContext | null {
  if (!ctx || !master || !enabled || ctx.state !== "running") return null;
  // A flurry of taps drops the extra sounds instead of piling them up (voices.ts).
  if (flag("voiceLimit") && !allowVoice(ctx.currentTime)) return null;
  return ctx;
}

// ---- where a sound comes from -------------------------------------------
let pan = 0;
const panners: StereoPannerNode[] = [];
/** The node a sound plays into: the master, or a panner left or right of it while heardAt() is playing one. */
function out(): AudioNode {
  const b = panBucket(pan);
  if (!ctx || !master || b === 0 || typeof ctx.createStereoPanner !== "function") return master!;
  const i = b + PAN_STEPS;
  if (!panners[i]) {
    panners[i] = ctx.createStereoPanner();
    panners[i].pan.value = b / PAN_STEPS;
    panners[i].connect(master);
  }
  return panners[i];
}

/** Plays the sounds made inside `play` from screen position `x` (-1 left edge .. 1 right edge), gently. */
export function heardAt(x: number, play: () => void): void {
  pan = flag("spatial") ? x * 0.6 : 0;
  try {
    play();
  } finally {
    pan = 0;
  }
}

// ---- music box ---------------------------------------------------------

let songWant: MusicMood | null = null;
let song: { mood: MusicMood; gain: GainNode; timer: number; loopAt: number; seed: number } | null = null;

/** One music-box note: a sine with a faint bell partial, a quick pluck and a long soft fade. */
function musicNote(c: AudioContext, to: AudioNode, t: number, f: number, vel: number, len: number): void {
  const o = c.createOscillator();
  o.type = "sine";
  o.frequency.value = f;
  const o2 = c.createOscillator();
  o2.type = "sine";
  o2.frequency.value = f * 3.01;
  const g = c.createGain();
  const g2 = c.createGain();
  g2.gain.value = 0.12;
  const tail = Math.max(0.35, len * 0.9);
  env(g, t, 0.0001 + vel * 0.5, 0.004, 0.02, tail);
  o.connect(g);
  o2.connect(g2).connect(g);
  g.connect(to);
  for (const n of [o, o2]) {
    n.start(t);
    n.stop(t + tail + 0.1);
  }
}

/**
 * Plays the mood's tune on a loop (a new variation each time round), quietly, or stops with null. Notes are
 * scheduled a little ahead on the audio clock, so timing stays steady even when a frame is slow.
 */
export function setMusic(mood: MusicMood | null): void {
  songWant = flag("music") ? mood : null;
  const c = ctx;
  if (!c || !master || c.state !== "running") return;
  if (song && song.mood === songWant) return;
  if (song) {
    const old = song;
    clearInterval(old.timer);
    old.gain.gain.setTargetAtTime(0.0001, c.currentTime, 0.3);
    setTimeout(() => old.gain.disconnect(), 1500);
    song = null;
  }
  if (!songWant) return;
  const gain = c.createGain();
  gain.gain.value = 0.0001;
  gain.gain.setTargetAtTime(0.09 * musicLevel + 0.0001, c.currentTime, 0.8);
  gain.connect(master);
  const s = { mood: songWant, gain, timer: 0, loopAt: c.currentTime + 0.3, seed: 1 + Math.floor(Math.random() * 1000) };
  const beat = 60 / bpmFor(s.mood);
  const schedule = () => {
    // Fill up to half a second ahead; a whole loop is queued when its start comes into view.
    while (s.loopAt < c.currentTime + 0.5) {
      // With sound off, keep time but make no notes.
      if (enabled) for (const n of melody(s.mood, s.seed)) if (n.hz) musicNote(c, gain, s.loopAt + n.at * beat, n.hz, n.vel, n.len * beat);
      s.loopAt += beatsPerLoop * beat;
      s.seed++;
    }
  };
  schedule();
  s.timer = window.setInterval(schedule, 250);
  song = s;
}

/** A small nudge to pitch so a repeated sound never sounds copied. */
const nudge = (x: number): number => (flag("soundVariation") ? vary(x, Math.random()) : x);

// ---- rooms and places --------------------------------------------------

let wet: GainNode | null = null;
/** The bath's echo: master also feeds a short, soft room reverb whose level is turned up in the bath. */
function reverbBus(c: AudioContext): GainNode {
  if (wet) return wet;
  const len = Math.floor(c.sampleRate * 1.1);
  const ir = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  const conv = c.createConvolver();
  conv.buffer = ir;
  wet = c.createGain();
  wet.gain.value = 0;
  master!.connect(conv).connect(wet).connect(c.destination);
  return wet;
}

/** "bath" turns the echo up; null turns it off. */
export function setRoom(room: "bath" | null): void {
  if (!ctx || !master) return;
  const g = reverbBus(ctx);
  const to = room === "bath" && flag("reverb") ? 0.32 : 0;
  g.gain.setTargetAtTime(to, ctx.currentTime, 0.25);
}

let bed: { src: AudioBufferSourceNode; gain: GainNode; lfo: OscillatorNode } | null = null;
let bedWant: string | null = null;
/**
 * A quiet looping sound bed for a place: slow waves (filtered noise that swells) by the sea, a soft low room
 * tone indoors. Crossfades over a second. Waits for audio to be unlocked by the first touch.
 */
export function setAmbience(place: string | null): void {
  bedWant = flag("ambience") ? place : null;
  const c = ctx;
  if (!c || !master || !noiseBuf || c.state !== "running") return;
  const t = c.currentTime;
  if (bed) {
    const old = bed;
    old.gain.gain.setTargetAtTime(0.0001, t, 0.4);
    setTimeout(() => {
      old.src.stop();
      old.lfo.stop();
    }, 2000);
    bed = null;
  }
  if (!bedWant) return;
  const sea = bedWant === "beach" || bedWant === "boat";
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = sea ? 520 : 180;
  const gain = c.createGain();
  gain.gain.value = 0.0001;
  const level = sea ? 0.05 : 0.018;
  gain.gain.setTargetAtTime(level, t, 0.6);
  // Waves: the level swells and falls every ~7 s.
  const lfo = c.createOscillator();
  lfo.frequency.value = sea ? 0.14 : 0.05;
  const depth = c.createGain();
  depth.gain.value = level * (sea ? 0.8 : 0.3);
  lfo.connect(depth).connect(gain.gain);
  src.connect(lp).connect(gain).connect(master);
  src.start(t);
  lfo.start(t);
  bed = { src, gain, lfo };
}

function env(g: GainNode, t: number, peak: number, attack: number, hold: number, release: number): void {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.setValueAtTime(peak, t + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
}

/** A rubbery toy squeak. pitch 1 is a medium squishy; bigger is higher. */
export function squeak(pitch = 1, length = 0.16, loud = 0.35): void {
  const c = ready();
  if (!c || !master) return;
  const t = c.currentTime;
  const f0 = 620 * pitch;
  const o = c.createOscillator();
  o.type = "triangle";
  o.frequency.setValueAtTime(f0 * 0.82, t);
  o.frequency.exponentialRampToValueAtTime(f0 * 1.35, t + length * 0.45);
  o.frequency.exponentialRampToValueAtTime(f0 * 1.05, t + length);
  const vib = c.createOscillator();
  vib.frequency.value = 38;
  const vg = c.createGain();
  vg.gain.value = f0 * 0.06;
  vib.connect(vg).connect(o.frequency);
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = f0 * 2.2;
  bp.Q.value = 1.6;
  const g = c.createGain();
  env(g, t, loud, 0.012, length * 0.5, length * 0.6);
  o.connect(bp).connect(g).connect(out());
  const o2 = c.createOscillator();
  o2.type = "sine";
  o2.frequency.setValueAtTime(f0 * 1.6, t);
  o2.frequency.exponentialRampToValueAtTime(f0 * 2.1, t + length * 0.5);
  const g2 = c.createGain();
  env(g2, t, loud * 0.35, 0.01, length * 0.3, length * 0.5);
  o2.connect(g2).connect(out());
  for (const n of [o, vib, o2]) {
    n.start(t);
    n.stop(t + length * 1.4);
  }
}

/** The slow sigh of a squishy puffing back up. */
export function sigh(pitch = 1): void {
  const c = ready();
  if (!c || !master || !noiseBuf) return;
  const t = c.currentTime;
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  const lp = c.createBiquadFilter();
  lp.type = "bandpass";
  lp.frequency.setValueAtTime(500 * pitch, t);
  lp.frequency.exponentialRampToValueAtTime(1400 * pitch, t + 0.7);
  lp.Q.value = 3;
  const g = c.createGain();
  env(g, t, 0.12, 0.08, 0.3, 0.45);
  s.connect(lp).connect(g).connect(out());
  s.start(t);
  s.stop(t + 1);
}

export function boing(pitch = 1): void {
  const c = ready();
  if (!c || !master) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = "sine";
  pitch = nudge(pitch);
  o.frequency.setValueAtTime(180 * pitch, t);
  o.frequency.exponentialRampToValueAtTime(520 * pitch, t + 0.08);
  o.frequency.exponentialRampToValueAtTime(260 * pitch, t + 0.3);
  const lfo = c.createOscillator();
  lfo.frequency.value = 22;
  const lg = c.createGain();
  lg.gain.value = 40 * pitch;
  lfo.connect(lg).connect(o.frequency);
  const g = c.createGain();
  env(g, t, 0.32, 0.01, 0.05, 0.3);
  o.connect(g).connect(out());
  for (const n of [o, lfo]) {
    n.start(t);
    n.stop(t + 0.42);
  }
}

export function thud(strength = 1): void {
  const c = ready();
  if (!c || !master) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(nudge(140), t);
  o.frequency.exponentialRampToValueAtTime(55, t + 0.18);
  const g = c.createGain();
  env(g, t, Math.min(0.5, 0.15 + strength * 0.2), 0.005, 0.02, 0.2);
  o.connect(g).connect(out());
  o.start(t);
  o.stop(t + 0.3);
}

/** A soft, rumbly purr while being petted. */
export function purr(seconds = 0.6): void {
  const c = ready();
  if (!c || !master || !noiseBuf) return;
  const t = c.currentTime;
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 320;
  const am = c.createGain();
  am.gain.value = 0;
  const lfo = c.createOscillator();
  lfo.frequency.value = 24;
  const lfoG = c.createGain();
  lfoG.gain.value = 0.5;
  lfo.connect(lfoG).connect(am.gain);
  const g = c.createGain();
  env(g, t, 0.28, 0.08, seconds * 0.6, seconds * 0.4);
  s.connect(lp).connect(am).connect(g).connect(out());
  s.start(t);
  lfo.start(t);
  s.stop(t + seconds + 0.1);
  lfo.stop(t + seconds + 0.1);
}

export function giggle(pitch = 1): void {
  const c = ready();
  if (!c) return;
  const notes = [1.0, 1.12, 0.98, 1.18, 1.05, 1.25];
  notes.forEach((n, i) => setTimeout(() => squeak(pitch * 1.25 * n, 0.08, 0.22), i * 85));
}

/** A little tune of soft squeaks, for musical squishies. */
export function hum(pitch = 1): void {
  const c = ready();
  if (!c) return;
  const notes = [1.0, 1.12, 1.26, 1.12, 1.33];
  notes.forEach((n, i) => setTimeout(() => squeak(pitch * n, 0.16, 0.16), i * 190));
}

export function whoosh(): void {
  const c = ready();
  if (!c || !master || !noiseBuf) return;
  const t = c.currentTime;
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(400, t);
  bp.frequency.exponentialRampToValueAtTime(2200, t + 0.25);
  const g = c.createGain();
  env(g, t, 0.18, 0.04, 0.08, 0.2);
  s.connect(bp).connect(g).connect(out());
  s.start(t);
  s.stop(t + 0.4);
}

export function yawn(pitch = 1): void {
  const c = ready();
  if (!c || !master) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = "triangle";
  o.frequency.setValueAtTime(520 * pitch, t);
  o.frequency.exponentialRampToValueAtTime(720 * pitch, t + 0.3);
  o.frequency.exponentialRampToValueAtTime(300 * pitch, t + 1.0);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 1400;
  const g = c.createGain();
  env(g, t, 0.16, 0.1, 0.5, 0.4);
  o.connect(lp).connect(g).connect(out());
  o.start(t);
  o.stop(t + 1.1);
}

/** Sparkly rising chime for happy moments (level up, new things). */
export function chime(big = false): void {
  const c = ready();
  if (!c || !master) return;
  const t = c.currentTime;
  const notes = big ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [783.99, 1046.5];
  const k = nudge(1);
  notes.forEach((f, i) => {
    const o = c.createOscillator();
    o.type = "sine";
    o.frequency.value = f * k;
    const o2 = c.createOscillator();
    o2.type = "sine";
    o2.frequency.value = f * 2.01 * k;
    const g = c.createGain();
    const st = t + i * (big ? 0.09 : 0.07);
    env(g, st, 0.16, 0.005, 0.03, big ? 0.7 : 0.4);
    const g2 = c.createGain();
    g2.gain.value = 0.25;
    o.connect(g).connect(out());
    o2.connect(g2).connect(g);
    o.start(st);
    o2.start(st);
    o.stop(st + 1);
    o2.stop(st + 1);
  });
}

export function pop(): void {
  const c = ready();
  if (!c || !master) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = "sine";
  const k = nudge(1);
  o.frequency.setValueAtTime(900 * k, t);
  o.frequency.exponentialRampToValueAtTime(240 * k, t + 0.07);
  const g = c.createGain();
  env(g, t, 0.3, 0.003, 0.01, 0.08);
  o.connect(g).connect(out());
  o.start(t);
  o.stop(t + 0.12);
}

/** Filtered noise that sweeps from one pitch to another: water sounds. */
function wash(from: number, to: number, seconds: number, loud: number, q = 1): void {
  const c = ready();
  if (!c || !master || !noiseBuf) return;
  const t = c.currentTime;
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = q;
  bp.frequency.setValueAtTime(from, t);
  bp.frequency.exponentialRampToValueAtTime(to, t + seconds);
  const g = c.createGain();
  env(g, t, loud, Math.min(0.08, seconds * 0.2), seconds * 0.5, seconds * 0.4);
  s.connect(bp).connect(g).connect(out());
  s.start(t);
  s.stop(t + seconds + 0.1);
}

/** A little splash. */
export function splash(): void {
  wash(1800, 500, 0.35, 0.22, 0.8);
}

/** The tap running for a while, filling the tub. */
export function pour(seconds = 2): void {
  wash(900, 1300, seconds, 0.12, 0.6);
}

/** The shower: a soft hiss. */
export function spray(): void {
  wash(3200, 2600, 0.5, 0.06, 0.5);
}

/** The tub draining: a gurgle that sinks away. */
export function drain(): void {
  const c = ready();
  if (!c || !master) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(260, t);
  o.frequency.exponentialRampToValueAtTime(70, t + 1.4);
  const lfo = c.createOscillator();
  lfo.frequency.value = 11;
  const lg = c.createGain();
  lg.gain.value = 60;
  lfo.connect(lg).connect(o.frequency);
  const g = c.createGain();
  env(g, t, 0.18, 0.05, 0.9, 0.5);
  o.connect(g).connect(out());
  for (const n of [o, lfo]) {
    n.start(t);
    n.stop(t + 1.6);
  }
  wash(700, 200, 1.4, 0.08, 1.5);
}

/** A friendly little ghost: "ooOOoo", rising and falling with a wobble. Cute, not scary. */
export function boo(pitch = 1): void {
  const c = ready();
  if (!c || !master) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = "sine";
  o.frequency.setValueAtTime(420 * pitch, t);
  o.frequency.exponentialRampToValueAtTime(700 * pitch, t + 0.35);
  o.frequency.exponentialRampToValueAtTime(380 * pitch, t + 0.9);
  const vib = c.createOscillator();
  vib.frequency.value = 6;
  const vg = c.createGain();
  vg.gain.value = 18 * pitch;
  vib.connect(vg).connect(o.frequency);
  const o2 = c.createOscillator();
  o2.type = "triangle";
  o2.frequency.setValueAtTime(840 * pitch, t);
  o2.frequency.exponentialRampToValueAtTime(1400 * pitch, t + 0.35);
  o2.frequency.exponentialRampToValueAtTime(760 * pitch, t + 0.9);
  const g = c.createGain();
  env(g, t, 0.2, 0.12, 0.45, 0.4);
  const g2 = c.createGain();
  g2.gain.value = 0.15;
  o.connect(g).connect(out());
  o2.connect(g2).connect(g);
  for (const n of [o, vib, o2]) {
    n.start(t);
    n.stop(t + 1.05);
  }
}

export function vibrate(ms: number): void {
  if (haptic(ms)) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    // not on this phone
  }
}
