// Small game-feel tools, each pure and tested (juice.test.ts), each behind a kill switch in flags.ts.
//
// - Hitstop: freeze the bun for a few frames when a squish pops or a toss lands hard, so the moment reads.
// - Trauma: camera shake from a decaying "trauma" value; the shake is trauma squared, so small bumps barely move
//   the camera and big ones settle smoothly. Off under reduced motion.
// - Apex hang: a little less gravity at the top of a hop or toss and a little more on the way down. Floatier at the
//   top, snappier landings.
// - Input buffer: a touch that lands a moment too early (mid-hop, still flying home) is kept and played as soon
//   as it can be, instead of being dropped.

/** A short freeze. `scale(dt)` gives the time the bun should step this frame: 0 while frozen. */
export class Hitstop {
  private left = 0;

  /** Freeze for `seconds` (a new hit only ever extends a freeze, never stacks past the longest). */
  hit(seconds: number): void {
    this.left = Math.max(this.left, Math.min(0.12, seconds));
  }

  scale(dt: number): number {
    if (this.left <= 0) return dt;
    this.left -= dt;
    // The frame the freeze ends on keeps whatever time is left over, so total time is never lost.
    return this.left < 0 ? -this.left : 0;
  }

  get frozen(): boolean {
    return this.left > 0;
  }
}

/** Smooth noise in -1..1 from a sum of sines (cheap and allocation-free). */
function wobble(t: number, seed: number): number {
  return (Math.sin(t * 37.1 + seed) * 0.6 + Math.sin(t * 61.7 + seed * 2.3) * 0.4);
}

export class Trauma {
  value = 0;

  constructor(readonly decay = 1.6) {}

  add(amount: number): void {
    this.value = Math.min(1, this.value + Math.max(0, amount));
  }

  step(dt: number): void {
    this.value = Math.max(0, this.value - this.decay * dt);
  }

  /** The shake this frame: roll in radians and a small x/y offset, all scaled by trauma². */
  shake(t: number, maxRoll = 0.02, maxShift = 0.05): { roll: number; x: number; y: number } {
    const s = this.value * this.value;
    return { roll: maxRoll * s * wobble(t, 1), x: maxShift * s * wobble(t, 7), y: maxShift * s * wobble(t, 13) };
  }
}

/** Gravity multiplier for a vertical speed: hang near the top, fall a little faster. */
export function apexGravity(vy: number, on = true): number {
  if (!on) return 1;
  if (Math.abs(vy) < 1.4) return 0.62;
  return vy < 0 ? 1.22 : 1;
}

/** Ease in and out (smoothstep): no sudden starts or stops on things a kid watches. */
export function easeInOut(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

/** Holds one early input for `window` seconds. */
export class InputBuffer<T> {
  private item: T | null = null;
  private at = 0;

  constructor(readonly window: number) {}

  push(item: T, now: number): void {
    this.item = item;
    this.at = now;
  }

  /** The buffered input if it is still fresh; empties the buffer either way. */
  take(now: number): T | null {
    const it = this.item;
    this.item = null;
    return it !== null && now - this.at <= this.window ? it : null;
  }

  get waiting(): boolean {
    return this.item !== null;
  }
}

/** How hard a landing was, 0..1, from the speed it hit at. */
export function impactStrength(speed: number): number {
  return Math.min(1, Math.max(0, (speed - 2) / 10));
}

/**
 * Screen offsets to try, in order, when a finger misses something small: the spot itself, then a ring close in,
 * then one a little farther out. Little fingers land near a baby squishy, not on it.
 */
export function magnetOffsets(radiusPx: number): Array<[number, number]> {
  const out: Array<[number, number]> = [[0, 0]];
  for (const r of [radiusPx * 0.5, radiusPx]) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      out.push([Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r)]);
    }
  }
  return out;
}
