// Safety nets for everything that reads untrusted text: saves, move codes and gift links (fuzzing), the rules a
// combined save must always keep (properties), and the save format itself (a golden snapshot, so a format change
// is always on purpose). Seeded, so a failure repeats.

import { describe, expect, it } from "vitest";
import { combineSaves, decodeSave, encodeSave } from "./move";
import { decodeGift } from "./gift";
import { freshSave, parseSave, TEAM_MAX, type Save } from "./save";
import { posterSave } from "./poster";
import { CATALOG } from "./catalog";

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789-_{}[]":,.0123456789truefalsenull ';
function junk(r: () => number, n: number): string {
  let out = "";
  for (let i = 0; i < n; i++) out += ALPHABET[Math.floor(r() * ALPHABET.length)];
  return out;
}

/** A random value shaped a little like a save field: numbers out of range, wrong types, nesting. */
function wild(r: () => number, depth = 0): unknown {
  const k = Math.floor(r() * 9);
  if (depth > 2) return k;
  switch (k) {
    case 0:
      return -1e9 + r() * 2e9;
    case 1:
      return NaN;
    case 2:
      return junk(r, Math.floor(r() * 12));
    case 3:
      return null;
    case 4:
      return [wild(r, depth + 1), wild(r, depth + 1)];
    case 5:
      return { [CATALOG[Math.floor(r() * CATALOG.length)].id]: wild(r, depth + 1), got: wild(r, depth + 1) };
    case 6:
      return r() < 0.5;
    case 7:
      return CATALOG[Math.floor(r() * CATALOG.length)].id;
    default:
      return Math.floor(r() * 200);
  }
}

/** The rules every save must keep, whatever it was read from. */
function checkSave(s: Save): void {
  expect(s.boxes).toBeGreaterThanOrEqual(0);
  expect(s.boxes).toBeLessThanOrEqual(99);
  expect(s.love).toBeGreaterThanOrEqual(0);
  expect(Number.isFinite(s.stars)).toBe(true);
  if (s.active !== null) expect(s.owned[s.active]).toBeDefined();
  expect(s.team.length).toBeLessThanOrEqual(TEAM_MAX);
  for (const id of s.team) {
    expect(s.owned[id]).toBeDefined();
    expect(id).not.toBe(s.active);
  }
  expect(new Set(s.babies.map((b) => b.key)).size).toBe(s.babies.length);
  expect(new Set(s.inbox.map((g) => g.key)).size).toBe(s.inbox.length);
  expect(Number.isFinite(s.rev)).toBe(true);
}

const FIELDS = Object.keys(freshSave()) as (keyof Save)[];

describe("fuzzing", () => {
  it("reads any text as a valid save without throwing", () => {
    const r = rng(1);
    for (let i = 0; i < 400; i++) checkSave(parseSave(junk(r, Math.floor(r() * 200))));
  });

  it("keeps every rule for saves with wild fields", () => {
    const r = rng(2);
    for (let i = 0; i < 600; i++) {
      const raw: Record<string, unknown> = { v: Math.floor(r() * 9) };
      for (const f of FIELDS) if (r() < 0.6) raw[f] = wild(r);
      checkSave(parseSave(JSON.stringify(raw)));
    }
  });

  it("refuses broken move codes and gift links without throwing", async () => {
    const r = rng(3);
    for (let i = 0; i < 200; i++) {
      const code = (r() < 0.5 ? "a2" : "a1") + junk(r, Math.floor(r() * 120));
      const s = await decodeSave(code);
      if (s) checkSave(s);
      expect(() => decodeGift(junk(r, Math.floor(r() * 60)))).not.toThrow();
    }
  });
});

describe("combining saves (properties)", () => {
  function randomSave(r: () => number, born: string): Save {
    const raw: Record<string, unknown> = { v: 7 };
    for (const f of FIELDS) if (r() < 0.5) raw[f] = wild(r);
    const s = parseSave(JSON.stringify(raw));
    for (const d of CATALOG) if (r() < 0.3) s.owned[d.id] = { got: 1_760_000_000_000 + Math.floor(r() * 1e9), mood: "bouncy" };
    s.born = born;
    s.rev = Math.floor(r() * 50);
    return parseSave(JSON.stringify(s));
  }

  it("never loses a squishy, keeps every rule, and gives a phone's save only once", () => {
    const r = rng(4);
    for (let i = 0; i < 150; i++) {
      const a = randomSave(r, "a");
      const b = randomSave(r, r() < 0.3 ? "a" : "b");
      const { save: ab } = combineSaves(a, b);
      checkSave(ab);
      if (a.born !== b.born) {
        for (const id of [...Object.keys(a.owned), ...Object.keys(b.owned)]) expect(ab.owned[id]).toBeDefined();
        // Bringing the same save in again adds nothing, even after spending.
        ab.boxes = 0;
        ab.cookies = 0;
        const again = combineSaves(ab, b);
        expect(again.added).toBe(0);
        expect(again.save.boxes).toBe(0);
        expect(again.save.cookies).toBe(0);
      } else {
        // Same save: the result is the newer copy's collection.
        const newer = b.rev > a.rev ? b : a;
        expect(Object.keys(ab.owned).sort()).toEqual(Object.keys(newer.owned).sort());
      }
    }
  });

  it("is the same save when combined with itself", () => {
    const r = rng(5);
    for (let i = 0; i < 50; i++) {
      const a = randomSave(r, "solo");
      expect(combineSaves(a, a).save).toEqual(a);
    }
  });
});

describe("save format (golden)", () => {
  it("stores and encodes the poster's save the same way as before", async () => {
    const s = posterSave("autumn", Date.UTC(2026, 9, 15));
    expect(JSON.stringify(s)).toMatchSnapshot();
    const back = await decodeSave(await encodeSave(s));
    expect(back && Object.keys(back.owned)).toEqual(Object.keys(s.owned));
  });
});
