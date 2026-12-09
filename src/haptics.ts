// What every touch feels like, in one table: a buzz length in ms (native.ts turns it into a light, medium or heavy
// iPhone tap). Softer squishies buzz a little less than firm ones, so heft is felt as well as seen. Pure, tested in
// juice.test.ts; the game only asks `buzzFor(...)` and plays the answer.

export type Touch =
  | "contact" // a finger lands on the bun
  | "tap"
  | "pressStart"
  | "pressTick" // while squeezing, getting firmer as it goes deeper
  | "release" // a squeeze lets go
  | "strokeTick" // a soft tick every so often while petting
  | "tickle"
  | "flick"
  | "hug"
  | "friend" // a friend, visitor or baby tapped
  | "landing"; // `k` is how hard, 0..1

const BASE: Record<Touch, number> = {
  contact: 6,
  tap: 10,
  pressStart: 14,
  pressTick: 6,
  release: 16,
  strokeTick: 5,
  tickle: 9,
  flick: 18,
  hug: 12,
  friend: 8,
  landing: 10,
};

/**
 * Buzz length for a touch. `k` (0..1) scales the ones that have a size (press depth, landing strength); `soft`
 * (0 firm .. 1 super soft) takes up to a quarter off. 0 means no buzz.
 */
export function buzzFor(touch: Touch, k = 0, soft = 0.5): number {
  let ms = BASE[touch];
  if (touch === "pressTick") ms += Math.round(k * 12);
  if (touch === "landing") ms += Math.round(k * 20);
  if (touch === "release") ms += Math.round(k * 8);
  ms *= 1 - Math.min(1, Math.max(0, soft)) * 0.25;
  return Math.max(4, Math.round(ms));
}

/** True when a stroke has gone far enough (in px) since the last tick to give another. */
export function strokeTickDue(sinceLastPx: number): boolean {
  return sinceLastPx >= 90;
}
