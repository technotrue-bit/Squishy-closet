import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { standsOnFloor } from "./contact";

describe("ground contact shadows", () => {
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  it("only for props standing on the floor", () => {
    expect(standsOnFloor(v(0, 0, 0), v(0.8, 1, 0.8), "")).toBe(true); // a chair
    expect(standsOnFloor(v(0, 0, 0), v(32, 0, 32), "ground")).toBe(false);
    expect(standsOnFloor(v(0, 2, 0), v(0.8, 1, 0.8), "")).toBe(false); // a shelf on the wall
    expect(standsOnFloor(v(0, 0, 0), v(0.1, 0.01, 0.1), "")).toBe(false); // a speck
    expect(standsOnFloor(v(0, 0, 0), v(10, 3, 10), "")).toBe(false); // too big to blob
    expect(standsOnFloor(v(0, 0, 0), v(0.5, 1, 0.5), "decals")).toBe(false);
  });
});
