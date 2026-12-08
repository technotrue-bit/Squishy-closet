// Sound budget and variation, kept apart from the Web Audio code so they can be tested.

/** New sounds allowed inside one short window. */
export const VOICE_MAX = 8;
const WINDOW = 0.25;
const starts: number[] = [];

/** True if a new sound may start at audio time `t`; records it if so. */
export function allowVoice(t: number, list: number[] = starts, max = VOICE_MAX): boolean {
  while (list.length && t - list[0] > WINDOW) list.shift();
  if (list.length >= max) return false;
  list.push(t);
  return true;
}

/** Nudges a pitch by up to ±4% from a 0..1 random number. */
export function vary(x: number, r: number): number {
  return x * (1 + (r - 0.5) * 0.08);
}
