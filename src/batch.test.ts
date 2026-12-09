import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { batchDecals, isFlatDecal, lookKey } from "./batch";

describe("static batching of floor decals", () => {
  it("knows a flat little decal from a prop", () => {
    expect(isFlatDecal({ x: 0.1, y: 0, z: 0.1 })).toBe(true);
    expect(isFlatDecal({ x: 0.4, y: 0.4, z: 0.4 })).toBe(false);
    expect(isFlatDecal({ x: 30, y: 0, z: 30 })).toBe(false); // the floor itself
    expect(isFlatDecal({ x: 2.4, y: 0, z: 1.2 })).toBe(true); // a contact shadow
  });

  it("merges same-look specks into one mesh in the same place, and leaves everything else alone", () => {
    const g = new THREE.Group();
    const pink = new THREE.MeshStandardMaterial({ color: "#ff88aa" });
    const pink2 = new THREE.MeshStandardMaterial({ color: "#ff88aa" });
    const blue = new THREE.MeshStandardMaterial({ color: "#88aaff" });
    const speck = (m: THREE.Material, x: number) => {
      const s = new THREE.Mesh(new THREE.CircleGeometry(0.05, 6).rotateX(-Math.PI / 2), m);
      s.position.set(x, 0.002, 1);
      g.add(s);
      return s;
    };
    for (let i = 0; i < 5; i++) speck(i % 2 ? pink : pink2, i);
    speck(blue, 9);
    speck(blue, 10);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.3), pink);
    g.add(ball);
    const named = speck(pink, 20);
    named.name = "keep";
    const before = new THREE.Box3().setFromObject(g);
    expect(lookKey(pink)).toBe(lookKey(pink2));
    const r = batchDecals(g);
    expect(r).toEqual({ merged: 5, batches: 1 });
    // 5 pink specks -> 1 batch; 2 blue (too few to bother), the ball and the named one stay.
    expect(g.children.length).toBe(1 + 2 + 1 + 1);
    expect(g.children).toContain(ball);
    expect(g.children).toContain(named);
    const after = new THREE.Box3().setFromObject(g);
    expect(after.min.distanceTo(before.min)).toBeLessThan(1e-6);
    expect(after.max.distanceTo(before.max)).toBeLessThan(1e-6);
  });
});

describe("merging a prop's parts", () => {
  it("leaves one mesh per material, in the same place, under the same group", async () => {
    const { mergeByMaterial } = await import("./batch");
    const { snowman } = await import("./seasonLook");
    const s = snowman(0.9);
    s.position.set(3, 0, -2);
    s.updateMatrixWorld(true);
    // Precise (vertex) boxes: a rotated part's quick box is looser than its vertices.
    const before = new THREE.Box3().setFromObject(s, true);
    let parts = 0;
    s.traverse((o) => (o as THREE.Mesh).isMesh && parts++);
    const n = mergeByMaterial(s);
    expect(parts).toBeGreaterThan(10);
    expect(n).toBe(5);
    expect(s.children.length).toBe(5);
    s.updateMatrixWorld(true);
    const after = new THREE.Box3().setFromObject(s, true);
    expect(after.min.distanceTo(before.min)).toBeLessThan(1e-5);
    expect(after.max.distanceTo(before.max)).toBeLessThan(1e-5);
    expect(s.scale.x).toBeCloseTo(0.9);
  });
});
