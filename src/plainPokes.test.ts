import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { pickLine, plainPokes, pokeableSize, pokeBounce } from "./plainPokes";

describe("things to tap off-season", () => {
  it("picks props, not the floor, the sea, walls or far-off things", () => {
    expect(pokeableSize({ x: 0.9, y: 1, z: 0.9 }, -3)).toBe(true); // a beach chair
    expect(pokeableSize({ x: 32, y: 0, z: 32 }, 0, "ground")).toBe(false);
    expect(pokeableSize({ x: 0.1, y: 0, z: 0.1 }, 1)).toBe(false); // a speck of sand
    expect(pokeableSize({ x: 3, y: 7, z: 2.5 }, -14)).toBe(true); // a building at the back
    expect(pokeableSize({ x: 6, y: 1.4, z: 6 }, -30, "isle")).toBe(false);
    expect(pokeableSize({ x: 1, y: 1, z: 1 }, -20)).toBe(false); // too far
    expect(pokeableSize({ x: 0.1, y: 0.5, z: 0.1 }, -3)).toBe(false); // a railing post
  });

  it("squashes, overshoots and settles exactly back", () => {
    expect(pokeBounce(0)).toEqual([1, 1]);
    expect(pokeBounce(0.5)).toEqual([1, 1]);
    const [, first] = pokeBounce(0.01);
    expect(first).toBeLessThan(0.9);
    const ys = Array.from({ length: 49 }, (_, i) => pokeBounce((i + 1) / 100)[1]);
    expect(Math.max(...ys)).toBeGreaterThan(1);
    for (let i = 1; i < 50; i++) {
      const [x, y] = pokeBounce(i / 100);
      expect(x * x * y).toBeCloseTo(1, 6); // about the same volume
    }
  });

  it("never says the same thing twice in a row", () => {
    const lines = ["a", "b", "c"];
    let last: string | null = null;
    for (let i = 0; i < 100; i++) {
      const next = pickLine(lines, last, (i * 0.37) % 1);
      expect(next).not.toBe(last);
      last = next;
    }
    expect(pickLine(["only"], "only", 0.5)).toBe("only");
  });

  it("answers a tap on a prop, bounces it and puts it back, and ignores job props", () => {
    const g = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.4), new THREE.MeshBasicMaterial());
    ball.position.set(0, 0.4, -3);
    const job = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.MeshBasicMaterial());
    job.position.set(2, 0.3, -3);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial());
    floor.name = "ground";
    g.add(ball, job, floor);
    g.updateMatrixWorld(true);
    const p = plainPokes("beach", g, [new THREE.Vector3(2, 0, -3)]);
    expect(p.count).toBe(1);
    const ray = new THREE.Raycaster(new THREE.Vector3(0, 0.4, 5), new THREE.Vector3(0, 0, -1));
    const hit = p.poke(ray)!;
    expect(hit.say.length).toBeGreaterThan(0);
    p.update(0.05);
    expect(ball.scale.y).toBeLessThan(1);
    for (let i = 0; i < 20; i++) p.update(0.05);
    expect(ball.scale.toArray()).toEqual([1, 1, 1]);
    const miss = new THREE.Raycaster(new THREE.Vector3(2, 0.3, 5), new THREE.Vector3(0, 0, -1));
    expect(p.poke(miss)).toBe(null);
  });
});
