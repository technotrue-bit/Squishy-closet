import { describe, expect, it } from "vitest";
import { apexGravity, easeInOut, Hitstop, impactStrength, InputBuffer, magnetOffsets, Trauma } from "./juice";

describe("hitstop", () => {
  it("freezes for the asked time and then gives back the leftover", () => {
    const h = new Hitstop();
    h.hit(0.05);
    let stepped = 0;
    let frozenFrames = 0;
    for (let i = 0; i < 10; i++) {
      const s = h.scale(1 / 60);
      if (s === 0) frozenFrames++;
      stepped += s;
    }
    // 50 ms at 60 fps is 3 held frames, and total simulated time is 10 frames minus the freeze.
    expect(frozenFrames).toBe(3);
    expect(stepped).toBeCloseTo(10 / 60 - 0.05, 6);
  });

  it("never stacks past the longest hit, and is capped", () => {
    const h = new Hitstop();
    h.hit(0.04);
    h.hit(0.03);
    h.hit(5);
    let n = 0;
    while (h.scale(1 / 120) === 0) n++;
    expect(n).toBeLessThanOrEqual(15); // 120 ms cap
  });
});

describe("trauma", () => {
  it("shakes by trauma squared and settles to exactly zero", () => {
    const t = new Trauma(1.6);
    t.add(0.5);
    const half = Math.abs(t.shake(0.3).x);
    t.value = 1;
    const full = Math.abs(t.shake(0.3).x);
    expect(half).toBeCloseTo(full * 0.25, 6);
    for (let i = 0; i < 120; i++) t.step(1 / 60);
    expect(t.value).toBe(0);
    const s = t.shake(1);
    expect(Math.abs(s.roll) + Math.abs(s.x) + Math.abs(s.y)).toBe(0);
  });

  it("never goes past 1", () => {
    const t = new Trauma();
    t.add(0.8);
    t.add(0.8);
    t.add(-3);
    expect(t.value).toBe(1);
  });
});

describe("apex hang", () => {
  it("rises at normal gravity, hangs at the top and falls faster", () => {
    expect(apexGravity(6)).toBe(1);
    expect(apexGravity(0.3)).toBeLessThan(1);
    expect(apexGravity(-6)).toBeGreaterThan(1);
    expect(apexGravity(-6, false)).toBe(1);
  });

  it("makes a hop take longer to rise than to fall", () => {
    let y = 0;
    let v = 6;
    let t = 0;
    let rise = 0;
    const dt = 1 / 240;
    while (y >= 0) {
      const was = v;
      v -= 15 * apexGravity(v) * dt;
      y += v * dt;
      t += dt;
      if (was > 0 && v <= 0) rise = t;
    }
    expect(rise).toBeGreaterThan(t - rise);
  });
});

describe("easing and buffering", () => {
  it("eases with no jump at either end", () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
    expect(easeInOut(0.5)).toBe(0.5);
    expect(easeInOut(0.05)).toBeLessThan(0.05);
    expect(easeInOut(2)).toBe(1);
  });

  it("plays an early input inside its window, once", () => {
    const b = new InputBuffer<string>(0.5);
    b.push("tap", 10);
    expect(b.waiting).toBe(true);
    expect(b.take(10.4)).toBe("tap");
    expect(b.take(10.41)).toBe(null);
    b.push("tap", 20);
    expect(b.take(20.6)).toBe(null);
  });

  it("measures impacts from 0 to 1", () => {
    expect(impactStrength(1)).toBe(0);
    expect(impactStrength(7)).toBeCloseTo(0.5);
    expect(impactStrength(40)).toBe(1);
  });
});

describe("touch magnetism", () => {
  it("tries the spot first, then nearer rings before farther ones", () => {
    const o = magnetOffsets(40);
    expect(o[0]).toEqual([0, 0]);
    expect(o.length).toBe(17);
    const d = o.map(([x, y]) => Math.hypot(x, y));
    for (let i = 1; i < d.length; i++) expect(d[i]).toBeGreaterThanOrEqual(d[i - 1] - 1);
    expect(Math.max(...d)).toBeLessThanOrEqual(40.5);
  });
});

describe("sound budget", () => {
  it("lets a handful of sounds through a flurry and then more once it passes", async () => {
    const { allowVoice, vary } = await import("./voices");
    const list: number[] = [];
    let ok = 0;
    for (let i = 0; i < 30; i++) if (allowVoice(i * 0.005, list, 8)) ok++;
    expect(ok).toBe(8);
    expect(allowVoice(1, list, 8)).toBe(true);
    expect(vary(100, 0)).toBeCloseTo(96);
    expect(vary(100, 1)).toBeCloseTo(104);
    expect(vary(100, 0.5)).toBe(100);
  });
});

describe("haptics map", () => {
  it("gives every touch a buzz, firmer for deeper presses and harder landings, softer for soft squishies", async () => {
    const { buzzFor, strokeTickDue } = await import("./haptics");
    for (const t of ["contact", "tap", "pressStart", "pressTick", "release", "strokeTick", "tickle", "flick", "hug", "friend", "landing"] as const) {
      expect(buzzFor(t)).toBeGreaterThanOrEqual(4);
    }
    expect(buzzFor("pressTick", 1)).toBeGreaterThan(buzzFor("pressTick", 0));
    expect(buzzFor("landing", 1, 0)).toBe(30);
    expect(buzzFor("landing", 1, 1)).toBeLessThan(buzzFor("landing", 1, 0));
    expect(strokeTickDue(89)).toBe(false);
    expect(strokeTickDue(90)).toBe(true);
  });
});

describe("stereo position", () => {
  it("rounds a screen position to a few pan steps and keeps the middle centred", async () => {
    const { panBucket, PAN_STEPS } = await import("./voices");
    expect(panBucket(0)).toBe(0);
    expect(panBucket(0.04)).toBe(0);
    expect(panBucket(1)).toBe(PAN_STEPS);
    expect(panBucket(-3)).toBe(-PAN_STEPS);
    expect(panBucket(NaN)).toBe(0);
  });
});
