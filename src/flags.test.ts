import { afterEach, describe, expect, it } from "vitest";
import { FLAG_DEFAULTS, flag, parseFlags, setFlagsForTest } from "./flags";
import { FrameStats } from "./frameStats";

afterEach(() => setFlagsForTest(null));

describe("kill switches", () => {
  it("reads on, off and bare names, and ignores names it doesn't know", () => {
    expect(parseFlags("hitstop:off,trauma, frameHud:on,nope:off")).toEqual({ hitstop: false, trauma: true, frameHud: true });
    expect(parseFlags("")).toEqual({});
    expect(parseFlags(null)).toEqual({});
  });

  it("falls back to the defaults", () => {
    setFlagsForTest({ hitstop: false });
    expect(flag("hitstop")).toBe(false);
    expect(flag("trauma")).toBe(FLAG_DEFAULTS.trauma);
  });
});

describe("frame stats", () => {
  it("gives the median, p99, 1% low and hitches", () => {
    const f = new FrameStats(1000, 1000 / 60);
    for (let i = 0; i < 990; i++) f.add(16);
    for (let i = 0; i < 10; i++) f.add(50);
    const r = f.report();
    expect(r.frames).toBe(1000);
    expect(r.p50).toBe(16);
    expect(r.p99).toBe(50);
    expect(r.low1).toBe(20);
    expect(r.hitches).toBe(10);
  });

  it("skips pauses and keeps only the newest frames", () => {
    const f = new FrameStats(4);
    f.add(5000);
    f.add(0);
    for (const ms of [40, 40, 10, 10, 10, 10]) f.add(ms);
    expect(f.report()).toMatchObject({ frames: 4, max: 10, hitches: 0 });
  });
});

describe("crash log", () => {
  it("keeps the newest notes, trims long ones and skips quick repeats", async () => {
    const { pushNote } = await import("./errors");
    let list: { at: number; msg: string }[] = [];
    for (let i = 0; i < 30; i++) list = pushNote(list, { at: i * 10_000, msg: `e${i}` });
    expect(list.length).toBe(20);
    expect(list[0].msg).toBe("e10");
    list = pushNote(list, { at: 300_000, msg: "e29" });
    expect(list.length).toBe(20);
    list = pushNote(list, { at: 400_000, msg: "x".repeat(1000) });
    expect(list[list.length - 1].msg.length).toBe(300);
  });
});

describe("frame sections", () => {
  it("averages each part's time per frame over the window", async () => {
    const { Sections } = await import("./frameStats");
    let t = 0;
    const s = new Sections(4, () => t);
    for (let f = 0; f < 4; f++) {
      s.start("deform");
      t += 2;
      s.stop("deform");
      s.start("render");
      t += f === 0 ? 8 : 4;
      s.stop("render");
      s.endFrame();
    }
    expect(s.report()).toEqual({ deform: 2, render: 5 });
    s.stop("never-started");
    expect(s.report().deform).toBe(2);
  });
});
