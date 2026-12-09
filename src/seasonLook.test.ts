import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { blossomTree, fallStep, flowerPatch, LAYOUT, lookFor, present, snowman, snowyPine } from "./seasonLook";
import { dressFor } from "./season";
import { pokeableSize } from "./plainPokes";
import { standsOnFloor } from "./contact";

const day = (m: number, d: number) => new Date(2027, m - 1, d, 12);

describe("which season's look", () => {
  it("is winter from the solstice to the equinox, spring until the summer solstice, then nothing", () => {
    expect(lookFor(day(12, 20))).toBe(null);
    expect(lookFor(day(12, 21))).toBe("winter");
    expect(lookFor(day(1, 15))).toBe("winter");
    expect(lookFor(day(3, 19))).toBe("winter");
    expect(lookFor(day(3, 20))).toBe("spring");
    expect(lookFor(day(6, 20))).toBe("spring");
    expect(lookFor(day(6, 21))).toBe(null);
    expect(lookFor(day(8, 1))).toBe(null);
  });

  it("never overlaps autumn or Halloween, every day of the year", () => {
    for (let i = 0; i < 366; i++) {
      const d = new Date(2028, 0, 1 + i, 12);
      if (dressFor(d)) expect(lookFor(d)).toBe(null);
    }
  });
});

describe("falling snow and petals", () => {
  it("falls, sways, stays in its box and comes back at the top somewhere new", () => {
    const box = { x0: -2, x1: 2, y0: 0, y1: 5, z0: -3, z1: -1 };
    const p = new Float32Array([0, 0.05, -2]);
    const loops = new Uint16Array(1);
    fallStep(p, 0, box, 1, 0.3, 0, 0.1, loops);
    expect(p[1]).toBe(5);
    expect(loops[0]).toBe(1);
    for (let s = 0; s < 2000; s++) {
      fallStep(p, 0, box, 1, 0.3, s * 0.016, 0.016, loops);
      expect(p[0]).toBeGreaterThanOrEqual(box.x0);
      expect(p[0]).toBeLessThanOrEqual(box.x1);
      expect(p[2]).toBeGreaterThanOrEqual(box.z0);
      expect(p[2]).toBeLessThanOrEqual(box.z1);
      expect(p[1]).toBeGreaterThanOrEqual(box.y0 - 0.02);
      expect(p[1]).toBeLessThanOrEqual(box.y1);
    }
    expect(loops[0]).toBeGreaterThan(5);
  });
});

describe("season props", () => {
  const sizeOf = (o: THREE.Object3D) => {
    o.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o);
    return { b, s: b.getSize(new THREE.Vector3()) };
  };

  it("stand on the floor, can be tapped, and get a contact shadow", () => {
    for (const o of [snowman(0.85), snowyPine(1.2), snowyPine(0.85, true), present(0.4, "#f00", "#ff0"), blossomTree(1.1), flowerPatch(7, 1)]) {
      const { b, s } = sizeOf(o);
      expect(b.min.y).toBeGreaterThanOrEqual(-0.01);
      expect(b.min.y).toBeLessThan(0.06);
      expect(pokeableSize(s, -5)).toBe(true);
      expect(standsOnFloor(b.min, s, "")).toBe(true);
    }
  });

  it("stand where every place's autumn props stand, never on top of each other", () => {
    for (const [id, L] of Object.entries(LAYOUT)) {
      const pts = [...L.trees.map(([x, z]) => ({ x, z })), ...L.mids.map(([x, z]) => ({ x, z })), ...L.smalls, ...L.ground, ...(L.snowOnly ?? [])];
      for (let i = 0; i < pts.length; i++)
        for (let j = i + 1; j < pts.length; j++) expect(Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z), `${id} ${i}-${j}`).toBeGreaterThan(0.6);
    }
  });
});
