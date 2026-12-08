// Frame times, kept in a fixed ring so recording never allocates. Gives the numbers a frame budget is judged by:
// median, p95, p99, the "1% low" frame rate and hitches (frames over twice the budget). The game exposes one on
// window.__frames so the benchmark (scripts/bench.mjs) and a phone tester (?flags=frameHud) read the same thing.

export interface FrameReport {
  frames: number;
  p50: number;
  p95: number;
  p99: number;
  max: number;
  /** Frames per second averaged over the slowest 1% of frames. */
  low1: number;
  /** Frames longer than twice the budget. */
  hitches: number;
}

export class FrameStats {
  private ring: Float32Array;
  private n = 0;
  private at = 0;
  private sorted: Float32Array;

  constructor(size = 1200, readonly budgetMs = 1000 / 60) {
    this.ring = new Float32Array(size);
    this.sorted = new Float32Array(size);
  }

  /** One frame's length in ms. Gaps over 250 ms are a pause (tab hidden), not a frame, and are skipped. */
  add(ms: number): void {
    if (!(ms > 0) || ms > 250) return;
    this.ring[this.at] = ms;
    this.at = (this.at + 1) % this.ring.length;
    if (this.n < this.ring.length) this.n++;
  }

  reset(): void {
    this.n = 0;
    this.at = 0;
  }

  report(): FrameReport {
    const n = this.n;
    if (!n) return { frames: 0, p50: 0, p95: 0, p99: 0, max: 0, low1: 0, hitches: 0 };
    const s = this.sorted.subarray(0, n);
    s.set(this.ring.subarray(0, n));
    s.sort();
    const pick = (q: number) => s[Math.min(n - 1, Math.floor(q * n))];
    const worst = Math.max(1, Math.floor(n * 0.01));
    let sum = 0;
    for (let i = n - worst; i < n; i++) sum += s[i];
    let hitches = 0;
    for (let i = 0; i < n; i++) if (s[i] > this.budgetMs * 2) hitches++;
    const r = (x: number) => Math.round(x * 100) / 100;
    return { frames: n, p50: r(pick(0.5)), p95: r(pick(0.95)), p99: r(pick(0.99)), max: r(s[n - 1]), low1: r(1000 / (sum / worst)), hitches };
  }
}

/**
 * CPU time per part of the frame (squishy, friends, the place, render…), averaged over the last `window` frames.
 * `start(name)` and `stop(name)` around each part; `report()` gives ms per frame for each. Allocation-free after
 * the first frame each name is seen.
 */
export class Sections {
  private sums = new Map<string, number>();
  private open = new Map<string, number>();
  private last: Record<string, number> = {};
  private frames = 0;

  constructor(
    readonly window = 60,
    private now: () => number = () => performance.now(),
  ) {}

  start(name: string): void {
    this.open.set(name, this.now());
  }

  stop(name: string): void {
    const t0 = this.open.get(name);
    if (t0 === undefined) return;
    this.sums.set(name, (this.sums.get(name) ?? 0) + this.now() - t0);
  }

  /** Call once per frame; every `window` frames the averages roll over. */
  endFrame(): void {
    if (++this.frames < this.window) return;
    const out: Record<string, number> = {};
    for (const [k, v] of this.sums) out[k] = Math.round((v / this.frames) * 100) / 100;
    this.last = out;
    for (const k of this.sums.keys()) this.sums.set(k, 0);
    this.frames = 0;
  }

  report(): Record<string, number> {
    return this.last;
  }
}
