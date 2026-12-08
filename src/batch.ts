// Static batching: a place's small flat decorations (specks on the floor, little dots and petals that never move
// and are never tapped) are drawn in one go per look, instead of one draw call each. Everything that moves,
// answers a tap or does a job is left exactly as it was.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** A flat little thing lying on the ground: worth merging. */
export function isFlatDecal(size: { x: number; y: number; z: number }): boolean {
  // Up to a few metres across (contact shadows, rugs, petals); the floor and the shoreline are far bigger.
  return size.y < 0.02 && Math.max(size.x, size.z) < 5;
}

/** Materials that draw the same can share one draw call. */
export function lookKey(m: THREE.Material): string | null {
  const s = m as THREE.MeshStandardMaterial;
  if (!(s.isMeshStandardMaterial || (m as THREE.MeshBasicMaterial).isMeshBasicMaterial)) return null;
  return [m.type, s.color?.getHexString(), s.map?.uuid ?? "-", m.transparent, m.opacity, s.roughness ?? "-", m.side, m.depthWrite].join("|");
}

/**
 * Merges the flat decals among `group`'s direct children. Returns how many meshes went into how many batches.
 * Only plain meshes with no children, one material and the same vertex attributes are merged.
 */
export function batchDecals(group: THREE.Group): { merged: number; batches: number } {
  group.updateMatrix();
  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  const buckets = new Map<string, THREE.Mesh[]>();
  for (const o of group.children) {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || mesh.children.length || Array.isArray(mesh.material) || mesh.name || (mesh as THREE.InstancedMesh).isInstancedMesh) continue;
    box.setFromObject(mesh);
    if (box.isEmpty()) continue;
    if (!isFlatDecal(box.getSize(size))) continue;
    const key = lookKey(mesh.material);
    if (!key) continue;
    const attrs = Object.keys(mesh.geometry.attributes).sort().join(",") + (mesh.geometry.index ? "+i" : "");
    const k = `${key}#${attrs}`;
    buckets.set(k, [...(buckets.get(k) ?? []), mesh]);
  }
  let merged = 0;
  let batches = 0;
  for (const meshes of buckets.values()) {
    if (meshes.length < 3) continue;
    const geos = meshes.map((m) => {
      m.updateMatrix();
      return m.geometry.clone().applyMatrix4(m.matrix);
    });
    const one = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!one) continue;
    const batch = new THREE.Mesh(one, meshes[0].material);
    batch.renderOrder = meshes[0].renderOrder;
    batch.name = "decals";
    for (const m of meshes) {
      group.remove(m);
      m.geometry.dispose();
    }
    group.add(batch);
    merged += meshes.length;
    batches++;
  }
  return { merged, batches };
}
