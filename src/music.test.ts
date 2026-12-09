import { describe, expect, it } from "vitest";
import { beatsPerLoop, melody, scaleHz, type MusicMood } from "./music";

const MOODS: MusicMood[] = ["plain", "autumn", "halloween", "bath", "winter", "spring"];

describe("music box", () => {
  it("is the same tune for the same mood and seed, and a different one for another seed", () => {
    expect(melody("plain", 3)).toEqual(melody("plain", 3));
    expect(melody("plain", 3)).not.toEqual(melody("plain", 4));
  });

  for (const mood of MOODS) {
    it(`keeps ${mood} in its scale, fills the loop exactly and ends each phrase home`, () => {
      for (let seed = 1; seed < 40; seed++) {
        const m = melody(mood, seed);
        const scale = scaleHz(mood);
        for (const n of m) if (n.hz) expect(scale.some((f) => Math.abs(f - n.hz) < 1e-6)).toBe(true);
        const end = m[m.length - 1];
        expect(end.at + end.len).toBe(beatsPerLoop);
        // Notes never overlap and leave no gaps.
        for (let i = 1; i < m.length; i++) expect(m[i].at).toBeCloseTo(m[i - 1].at + m[i - 1].len, 9);
        // The last note of each 16-beat phrase is the root (in either octave).
        for (const phrase of [16, 32]) {
          const last = m.filter((n) => n.at < phrase).pop()!;
          expect([scale[0], scale[scale.length / 2]].some((f) => Math.abs(f - last.hz) < 1e-6)).toBe(true);
        }
      }
    });
  }
});
