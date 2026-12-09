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

/**
 * Merges one prop's parts that share a material into a single mesh each (a snowman: 14 parts, 5 materials, 5 draw
 * calls). The prop's own group, position and scale stay, so it still bounces as one when tapped. Returns how many
 * meshes it has after.
 */
export function mergeByMaterial(prop: THREE.Group): number {
  prop.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(prop.matrixWorld).invert();
  const buckets = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[] }>();
  prop.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const geo = m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    const plain = geo.index ? geo.toNonIndexed() : geo;
    const key = `${m.material.uuid}|${Object.keys(plain.attributes).sort().join(",")}`;
    const b = buckets.get(key) ?? { mat: m.material, geos: [], meshes: [] };
    b.geos.push(plain);
    b.meshes.push(m);
    buckets.set(key, b);
  });
  let out = 0;
  for (const b of buckets.values()) {
    const one = b.geos.length > 1 ? mergeGeometries(b.geos, false) : b.geos[0];
    if (!one) continue;
    for (const m of b.meshes) m.removeFromParent();
    prop.add(new THREE.Mesh(one, b.mat));
    out++;
  }
  // Empty helper groups left behind are dropped.
  for (const c of [...prop.children]) if (!(c as THREE.Mesh).isMesh && c.children.length === 0) prop.remove(c);
  return out;
}
