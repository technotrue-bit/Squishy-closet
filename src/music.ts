// A music-box tune, written by the game itself (no recordings). `melody()` is pure and tested: the same mood and
// seed always give the same tune, every note sits in the mood's scale, and phrases end on the home note so a
// loop never sounds cut off. audio.ts plays it quietly under everything else.

export type MusicMood = "plain" | "autumn" | "halloween" | "bath" | "winter" | "spring";

export interface Note {
  /** Beat it starts on, from 0. */
  at: number;
  /** Length in beats. */
  len: number;
  /** Frequency in Hz, or 0 for a rest. */
  hz: number;
  /** 0..1. */
  vel: number;
}

const SCALES: Record<MusicMood, { root: number; steps: number[]; bpm: number }> = {
  // Major pentatonic on C: bright and simple.
  plain: { root: 523.25, steps: [0, 2, 4, 7, 9], bpm: 84 },
  // Minor pentatonic on A: cozy, a little wistful.
  autumn: { root: 440, steps: [0, 3, 5, 7, 10], bpm: 76 },
  // A friendly spooky colour: minor with a raised sixth (dorian) on D.
  halloween: { root: 587.33, steps: [0, 2, 3, 7, 9], bpm: 92 },
  // Winter: slow and twinkly, major pentatonic on G, like a snow globe.
  winter: { root: 783.99, steps: [0, 2, 4, 7, 9], bpm: 70 },
  // Spring: bright and skipping, a major scale with no fourth on F.
  spring: { root: 698.46, steps: [0, 2, 4, 7, 9, 11], bpm: 96 },
  // Bubbly and high for bath time.
  bath: { root: 698.46, steps: [0, 2, 4, 7, 9], bpm: 100 },
};

export const beatsPerLoop = 32;

export function bpmFor(mood: MusicMood): number {
  return SCALES[mood].bpm;
}

const hz = (root: number, semis: number) => root * Math.pow(2, semis / 12);

/** Every frequency a mood's tune may use (two octaves of its scale). */
export function scaleHz(mood: MusicMood): number[] {
  const { root, steps } = SCALES[mood];
  const out: number[] = [];
  for (const oct of [0, 12]) for (const s of steps) out.push(hz(root, s + oct));
  return out;
}

function rng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 2 ** 32;
  };
}

/** Eight bars of four beats: small steps more than leaps, a rest now and then, and each four-bar phrase ends home. */
export function melody(mood: MusicMood, seed = 1): Note[] {
  const r = rng(seed * 7919 + mood.length * 104729);
  const notes = scaleHz(mood);
  const notesLen = notes.length;
  const out: Note[] = [];
  let i = Math.floor(notesLen / 2);
  let beat = 0;
  while (beat < beatsPerLoop) {
    const phraseEnd = beat % 16 >= 14;
    const len = phraseEnd ? 16 - (beat % 16) : r() < 0.25 ? 2 : r() < 0.15 ? 0.5 : 1;
    if (phraseEnd) {
      // Home: the root, in whichever octave is nearer.
      i = i >= notesLen / 2 ? notesLen / 2 : 0;
      out.push({ at: beat, len, hz: notes[i], vel: 0.8 });
    } else if (r() < 0.12) {
      out.push({ at: beat, len, hz: 0, vel: 0 });
    } else {
      const step = r() < 0.75 ? (r() < 0.5 ? -1 : 1) : r() < 0.5 ? -2 : 2;
      i = Math.max(0, Math.min(notesLen - 1, i + step));
      out.push({ at: beat, len, hz: notes[i], vel: beat % 4 === 0 ? 0.75 : 0.55 });
    }
    beat += len;
  }
  return out;
}
