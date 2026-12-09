// Ground contact: a soft shadow under each prop that stands on the floor, so it sits on the ground instead of
// floating over it (the same soft blob the squishies have). All share one material, so batch.ts draws them in
// one call. Props near job spots are skipped: they come and go as jobs are done.

import * as THREE from "three";
import { shadowTex } from "./scene";

/** True for something standing on the floor that is a prop, not the floor, the sea or a wall. */
export function standsOnFloor(min: THREE.Vector3, size: THREE.Vector3, name: string): boolean {
  if (["ground", "sea", "wall", "sky", "sun", "isle", "decals", "snow", "petals"].includes(name)) return false;
  const foot = Math.max(size.x, size.z);
  return min.y < 0.06 && min.y > -0.2 && size.y > 0.15 && foot > 0.2 && foot < 4;
}

let mat: THREE.MeshBasicMaterial | null = null;

/** Adds a contact shadow under each standing prop in `group`; returns how many. */
export function groundContacts(group: THREE.Group, avoid: THREE.Vector3[]): number {
  mat ??= new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, opacity: 1 });
  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const add: THREE.Mesh[] = [];
  for (const o of group.children) {
    box.setFromObject(o);
    if (box.isEmpty()) continue;
    box.getSize(size);
    box.getCenter(mid);
    if (!standsOnFloor(box.min, size, o.name)) continue;
    if (avoid.some((a) => Math.hypot(a.x - mid.x, a.z - mid.z) < 1.1)) continue;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat);
    s.scale.set(size.x * 1.7, 1, size.z * 1.7);
    s.position.set(mid.x, 0.004, mid.z);
    s.renderOrder = -1;
    add.push(s);
  }
  for (const s of add) group.add(s);
  return add.length;
}
