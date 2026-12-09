// Things to tap in the plain places. Autumn and Halloween bring their own pokeable props (autumn.ts,
// halloween.ts); the rest of the year the places used to have nothing to find. Here every mid-sized prop a place
// already has (a beach ball, a lamp, a lamp post, a bookshelf, a crate) answers a tap: it squashes, springs back
// with a little overshoot and says something. The floor, the sea, walls and far-off things are left alone, and so
// are job props, which move on their own.

import * as THREE from "three";
import type { PlaceId } from "./places";

export interface PokeAnswer {
  at: THREE.Vector3;
  say: string;
  boo: boolean;
  leaves?: boolean;
}

const LINES: Record<PlaceId, string[]> = {
  table: ["Clink!", "Tea party!", "Boop!", "So pretty!", "Sip sip!"],
  beach: ["Splish!", "Sandy toes!", "Sunny day!", "Boing!", "Ahoy!"],
  boat: ["Ahoy!", "Splash!", "Heave ho!", "Wave hello!", "Toot toot!"],
  room: ["Boop!", "So cozy!", "Story time?", "Peekaboo!", "Comfy!"],
  city: ["Beep beep!", "Hello city!", "Ding ding!", "Zoom!", "Wow, so tall!"],
};

const SKIP_NAMES = new Set(["ground", "sea", "wall", "sky", "sun", "isle", "snow", "petals", "decals"]);

export interface Size {
  x: number;
  y: number;
  z: number;
}

/**
 * A prop worth a tap: big enough to find with a finger, small enough to be a thing (not the floor or the sky),
 * standing up off the ground, not a thin post or rail, and close enough to be in play.
 */
export function pokeableSize(size: Size, centerZ: number, name = ""): boolean {
  if (SKIP_NAMES.has(name)) return false;
  const [, second, big] = [size.x, size.y, size.z].sort((a, b) => a - b);
  // Two sides at least a little wide: thin posts and rails are not a thing to tap.
  return big >= 0.25 && big <= 7.5 && second >= 0.2 && size.y >= 0.2 && centerZ > -15;
}

/** The squash and spring-back of a tapped prop over half a second: [width scale, height scale]. Ends at [1, 1]. */
export function pokeBounce(t: number): [number, number] {
  if (t <= 0 || t >= 0.5) return [1, 1];
  const k = t / 0.5;
  // A damped wobble: squashed at first, then a stretch past rest, settling to 1.
  const y = 1 - 0.16 * Math.cos(k * Math.PI * 2.5) * Math.pow(1 - k, 2);
  const x = 1 / Math.sqrt(y); // keep the volume about the same
  return [x, y];
}

/** A line to say: never the same twice in a row. */
export function pickLine(lines: string[], last: string | null, r: number): string {
  const pool = lines.length > 1 ? lines.filter((l) => l !== last) : lines;
  return pool[Math.min(pool.length - 1, Math.floor(r * pool.length))];
}

interface Prop {
  obj: THREE.Object3D;
  base: THREE.Vector3;
  t: number;
}

/**
 * Makes a place's props pokeable. `avoid` are spots (job props, your squishy's box) whose nearby props are left
 * alone. Returns the poke and an update to run every frame.
 */
export function plainPokes(
  id: PlaceId,
  group: THREE.Group,
  avoid: THREE.Vector3[],
): { poke(ray: THREE.Raycaster): PokeAnswer | null; update(dt: number): void; count: number } {
  const props: Prop[] = [];
  const box = new THREE.Box3();
  const size = new THREE.Vector3();
  const mid = new THREE.Vector3();
  for (const o of group.children) {
    box.setFromObject(o);
    if (box.isEmpty()) continue;
    box.getSize(size);
    box.getCenter(mid);
    if (!pokeableSize(size, mid.z, o.name)) continue;
    if (avoid.some((a) => Math.hypot(a.x - mid.x, a.z - mid.z) < 1.1)) continue;
    props.push({ obj: o, base: o.scale.clone(), t: -1 });
  }
  let last: string | null = null;
  return {
    count: props.length,
    poke(ray) {
      let best: { p: Prop; d: number; at: THREE.Vector3 } | null = null;
      for (const p of props) {
        const hit = ray.intersectObject(p.obj, true)[0];
        if (hit && (!best || hit.distance < best.d)) best = { p, d: hit.distance, at: hit.point };
      }
      if (!best) return null;
      // A new tap restarts the bounce from the prop's own resting size.
      if (best.p.t < 0) best.p.base.copy(best.p.obj.scale);
      best.p.t = 0;
      // Season props (seasonLook.ts) carry their own lines.
      last = pickLine((best.p.obj.userData.lines as string[] | undefined) ?? LINES[id], last, Math.random());
      return { at: best.at, say: last, boo: false };
    },
    update(dt) {
      for (const p of props) {
        if (p.t < 0) continue;
        p.t += dt;
        const [x, y] = pokeBounce(p.t);
        p.obj.scale.set(p.base.x * x, p.base.y * y, p.base.z * x);
        if (p.t >= 0.5) {
          p.obj.scale.copy(p.base);
          p.t = -1;
        }
      }
    },
  };
}
