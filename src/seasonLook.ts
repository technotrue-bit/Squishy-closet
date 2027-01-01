// Winter and spring in the places. Autumn and Halloween have their own dress (autumn.ts, halloween.ts); the rest
// of the year used to look the same every day. Now, from the winter solstice (December 21) to the spring equinox
// (March 20) the places get snowmen, snowy pines, presents, patches of snow and falling snow; from then until the
// summer solstice (June 21) blossom trees, flower patches, butterflies and drifting petals. Summer stays as the
// places are. Each prop stands on a spot autumn uses too (known to be in view and out of everyone's way), is solid
// so squishies hop round it, gets a contact shadow, and answers a tap (plainPokes.ts) with a line of its season.

import * as THREE from "three";
import type { PlaceScene } from "./placeScenes";
import type { PlaceId } from "./places";
import { mergeByMaterial } from "./batch";
import type { Steps } from "./slices";

export type Look = "winter" | "spring";

/** The season's look for a day outside autumn and Halloween (which dress the places themselves), or null. */
export function lookFor(d: Date): Look | null {
  const m = d.getMonth();
  const day = d.getDate();
  if ((m === 11 && day >= 21) || m === 0 || m === 1 || (m === 2 && day < 20)) return "winter";
  if ((m === 2 && day >= 20) || m === 3 || m === 4 || (m === 5 && day < 21)) return "spring";
  return null;
}

export const LOOK_LINES: Record<Look, string[]> = {
  winter: ["Brrr!", "Snow day!", "So frosty!", "Snowball!", "Cozy and warm!", "Ho ho ho!"],
  spring: ["Spring is here!", "So pretty!", "Smell the flowers!", "Tweet tweet!", "Blossoms!", "Flutter flutter!"],
};

export const LOOK_GREETING: Record<Look, string> = { winter: "Happy Winter! ❄️", spring: "Happy Spring! 🌸" };

// ---- falling snow and petals -----------------------------------------------------------

export interface FallBox {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

/** A tiny repeatable random number from an index (no Math.random: the same flakes every time). */
export const hash = (i: number, k = 0) => ((Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;

/**
 * One step of a falling flake or petal: down at its own speed, swaying side to side, back to the top (somewhere
 * new) once it reaches the bottom. Pure, so it is tested; writes into `p` ([x, y, z]).
 */
export function fallStep(p: Float32Array, i: number, box: FallBox, speed: number, sway: number, t: number, dt: number, loops: Uint16Array): void {
  const k = i * 3;
  p[k + 1] -= speed * dt;
  p[k] += Math.sin(t * 0.9 + i * 1.7) * sway * dt;
  p[k + 2] += Math.cos(t * 0.7 + i * 2.3) * sway * 0.5 * dt;
  if (p[k + 1] < box.y0) {
    const n = ++loops[i];
    p[k] = box.x0 + hash(i, n * 3 + 1) * (box.x1 - box.x0);
    p[k + 1] = box.y1;
    p[k + 2] = box.z0 + hash(i, n * 3 + 2) * (box.z1 - box.z0);
  }
  // Swaying never carries one out of its box sideways.
  p[k] = Math.min(box.x1, Math.max(box.x0, p[k]));
  p[k + 2] = Math.min(box.z1, Math.max(box.z0, p[k + 2]));
}

/** Snowflakes (little white puffs) or petals (pink ovals that tumble) falling through a box. */
export class Flurry {
  readonly mesh: THREE.InstancedMesh;
  private p: Float32Array;
  private loops: Uint16Array;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private s = new THREE.Vector3();
  private v = new THREE.Vector3();

  constructor(
    readonly kind: "snow" | "petals",
    private box: FallBox,
    readonly count: number,
  ) {
    const geo = kind === "snow" ? new THREE.IcosahedronGeometry(0.045, 0) : new THREE.CircleGeometry(0.06, 6).scale(1, 0.7, 1);
    const mat =
      kind === "snow"
        ? new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.92 })
        : new THREE.MeshStandardMaterial({ color: "#ffc4dc", roughness: 0.7, side: THREE.DoubleSide });
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.name = kind;
    this.mesh.frustumCulled = false;
    this.p = new Float32Array(count * 3);
    this.loops = new Uint16Array(count);
    for (let i = 0; i < count; i++) {
      this.p[i * 3] = box.x0 + hash(i, 1) * (box.x1 - box.x0);
      this.p[i * 3 + 1] = box.y0 + hash(i, 2) * (box.y1 - box.y0);
      this.p[i * 3 + 2] = box.z0 + hash(i, 3) * (box.z1 - box.z0);
    }
    this.step(0, 0);
  }

  step(dt: number, t: number): void {
    const snow = this.kind === "snow";
    for (let i = 0; i < this.count; i++) {
      fallStep(this.p, i, this.box, snow ? 0.55 + hash(i, 4) * 0.4 : 0.35 + hash(i, 4) * 0.3, snow ? 0.25 : 0.5, t, dt, this.loops);
      this.v.set(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]);
      if (snow) this.q.identity();
      else this.q.setFromEuler(this.e.set(t * (1 + hash(i, 5)) + i, t * 0.7 + i * 2, t * 0.5));
      this.s.setScalar(0.7 + hash(i, 6) * 0.6);
      this.mesh.setMatrixAt(i, this.m.compose(this.v, this.q, this.s));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---- props --------------------------------------------------------------------------------

const mats = new Map<string, THREE.MeshStandardMaterial>();
/** One material per colour, shared by every prop that uses it (fewer programs, and batch.ts can merge them). */
function mat(color: string, rough = 0.75): THREE.MeshStandardMaterial {
  const key = `${color}/${rough}`;
  let m = mats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough });
    mats.set(key, m);
  }
  return m;
}

function part(g: THREE.Object3D, geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, rough?: number): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat(color, rough));
  m.position.set(x, y, z);
  g.add(m);
  return m;
}

/** A snowman: three snowballs, coal eyes and buttons, a carrot nose, a red scarf and twig arms. About 1.6 tall at s=1. */
export function snowman(s = 1): THREE.Group {
  const g = new THREE.Group();
  const snow = "#f6f9ff";
  part(g, new THREE.SphereGeometry(0.42, 18, 14), snow, 0, 0.38, 0, 0.9).scale.set(1, 0.92, 1);
  part(g, new THREE.SphereGeometry(0.31, 18, 14), snow, 0, 0.92, 0, 0.9);
  part(g, new THREE.SphereGeometry(0.23, 18, 14), snow, 0, 1.33, 0, 0.9);
  for (const x of [-0.08, 0.08]) part(g, new THREE.SphereGeometry(0.03, 8, 6), "#2b2730", x, 1.38, 0.2, 0.4);
  for (const y of [0.85, 0.98]) part(g, new THREE.SphereGeometry(0.035, 8, 6), "#2b2730", 0, y, 0.29, 0.4);
  const nose = part(g, new THREE.ConeGeometry(0.035, 0.2, 10), "#ff8a3c", 0, 1.32, 0.3);
  nose.rotation.x = Math.PI / 2;
  const scarf = part(g, new THREE.TorusGeometry(0.2, 0.05, 8, 24), "#e8455e", 0, 1.14, 0);
  scarf.rotation.x = Math.PI / 2;
  part(g, new THREE.BoxGeometry(0.09, 0.26, 0.04), "#e8455e", 0.12, 1.02, 0.2).rotation.z = 0.25;
  for (const side of [-1, 1]) {
    const arm = part(g, new THREE.CylinderGeometry(0.018, 0.022, 0.5, 6), "#7a4b2a", side * 0.42, 1.0, 0);
    arm.rotation.z = side * -1.0;
  }
  g.scale.setScalar(s);
  return g;
}

/** A pine with snow on each tier (and, indoors, a few baubles). About 2.4 tall at s=1. */
export function snowyPine(s = 1, baubles = false): THREE.Group {
  const g = new THREE.Group();
  part(g, new THREE.CylinderGeometry(0.1, 0.13, 0.45, 8), "#7a4b2a", 0, 0.22, 0);
  const tiers: [number, number, number][] = [
    [0.85, 0.9, 0.75],
    [0.65, 0.8, 1.3],
    [0.45, 0.7, 1.8],
  ];
  tiers.forEach(([r, h, y], i) => {
    part(g, new THREE.ConeGeometry(r, h, 12), "#3f8a5f", 0, y, 0);
    // A cap of snow, a little smaller and higher, so green shows under the white.
    part(g, new THREE.ConeGeometry(r * 0.72, h * 0.5, 12), "#f6f9ff", 0, y + h * 0.3, 0, 0.9);
    if (baubles)
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + i;
        part(g, new THREE.SphereGeometry(0.05, 8, 6), ["#ff5c8a", "#ffd24d", "#6ac8ff", "#b48cff"][(k + i) % 4], Math.sin(a) * r * 0.8, y - h * 0.3, Math.cos(a) * r * 0.8, 0.3);
      }
  });
  if (baubles) part(g, new THREE.OctahedronGeometry(0.1, 0), "#ffd24d", 0, 2.25, 0, 0.3);
  g.scale.setScalar(s);
  return g;
}

/** A wrapped present with a ribbon and a bow. `w` wide. */
export function present(w: number, color: string, ribbon: string): THREE.Group {
  const g = new THREE.Group();
  const h = w * 0.8;
  part(g, new THREE.BoxGeometry(w, h, w), color, 0, h / 2, 0, 0.6);
  part(g, new THREE.BoxGeometry(w * 1.02, h * 1.01, w * 0.16), ribbon, 0, h / 2, 0, 0.5);
  part(g, new THREE.BoxGeometry(w * 0.16, h * 1.01, w * 1.02), ribbon, 0, h / 2, 0, 0.5);
  for (const side of [-1, 1]) {
    const bow = part(g, new THREE.TorusGeometry(w * 0.14, w * 0.045, 6, 14), ribbon, side * w * 0.12, h + w * 0.09, 0, 0.5);
    bow.rotation.y = Math.PI / 2;
    bow.rotation.z = side * 0.5;
  }
  return g;
}

/** A soft patch of snow lying on the ground (flat, so batch.ts draws all of them at once). */
export function snowPatch(r: number, k: number): THREE.Mesh {
  const geo = new THREE.CircleGeometry(r, 20).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, mat("#f6f9ff", 0.95));
  m.scale.set(1, 1, 0.6 + hash(k, 9) * 0.3);
  m.rotation.y = hash(k, 8) * Math.PI;
  return m;
}

/** A blossom tree: a trunk and soft pink clouds of flowers. About 2.6 tall at s=1. */
export function blossomTree(s = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = part(g, new THREE.CylinderGeometry(0.1, 0.16, 1.3, 8), "#8a5a3a", 0, 0.65, 0);
  trunk.rotation.z = 0.06;
  const pinks = ["#ffc4dc", "#ffb0cf", "#ffd8e8"];
  const blobs: [number, number, number, number][] = [
    [0, 1.75, 0, 0.62],
    [-0.45, 1.55, 0.12, 0.45],
    [0.45, 1.6, -0.1, 0.48],
    [0.05, 2.15, 0.05, 0.4],
  ];
  blobs.forEach(([x, y, z, r], i) => part(g, new THREE.SphereGeometry(r, 16, 12), pinks[i % 3], x, y, z, 0.85));
  g.scale.setScalar(s);
  return g;
}

/** A little patch of flowers: stems with round blooms in a few colours. */
export function flowerPatch(n: number, k: number): THREE.Group {
  const g = new THREE.Group();
  const colors = ["#ff8fb8", "#ffd24d", "#b48cff", "#ff9a6a", "#8fd8ff"];
  for (let i = 0; i < n; i++) {
    const a = hash(k * 10 + i, 1) * Math.PI * 2;
    const r = 0.12 + hash(k * 10 + i, 2) * 0.28;
    const h = 0.22 + hash(k * 10 + i, 3) * 0.18;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    part(g, new THREE.CylinderGeometry(0.012, 0.015, h, 5), "#5aa84a", x, h / 2, z);
    part(g, new THREE.SphereGeometry(0.075, 10, 8), colors[(k + i) % colors.length], x, h + 0.03, z, 0.6).scale.set(1, 0.6, 1);
    part(g, new THREE.SphereGeometry(0.03, 8, 6), "#fff3a8", x, h + 0.07, z, 0.5);
  }
  return g;
}

/** A butterfly: two wings on a hinge. Flaps and loops on its own (see Butterflies). */
function butterfly(color: string): { obj: THREE.Group; left: THREE.Mesh; right: THREE.Mesh } {
  const obj = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, side: THREE.DoubleSide });
  const wing = new THREE.CircleGeometry(0.09, 10).scale(1, 0.75, 1).translate(0.09, 0, 0);
  const left = new THREE.Mesh(wing, m);
  const right = new THREE.Mesh(wing, m);
  right.scale.x = -1;
  obj.add(left, right);
  obj.rotation.x = -Math.PI / 2.4;
  return { obj, left, right };
}

// ---- dressing a place -------------------------------------------------------------------

interface Spot {
  x: number;
  z: number;
}

/** Where each place's season props stand: spots autumn uses too, so they are known to be in view and clear. */
interface Layout {
  /** Big things: pines in winter, blossom trees in spring. [x, z, scale] */
  trees: [number, number, number][];
  /** Middle things: snowmen in winter, flower patches in spring. [x, z, scale] */
  mids: [number, number, number][];
  /** Small things: presents in winter, flower patches in spring. */
  smalls: Spot[];
  /** Ground: snow patches in winter, little flowers in spring (flat or tiny, so not solid: anyone may hop over). */
  ground: Spot[];
  /** More snow patches, winter only (where friends pass close by). */
  snowOnly?: Spot[];
  /** Where the snow or petals fall, or null indoors. */
  fall: FallBox | null;
  /** Indoors: a decorated tree instead of a snowy one. */
  indoor?: boolean;
}

const S = (x: number, z: number): Spot => ({ x, z });

export const LAYOUT: Record<PlaceId, Layout> = {
  table: {
    trees: [[-6.8, -8.6, 1.2], [6.9, -8.9, 1.3], [-2.8, -11.8, 1.05], [3.4, -12.2, 1.15]],
    mids: [[2.1, -7.6, 0.85]],
    smalls: [S(-1.3, -7.5), S(0.4, -8.3)],
    ground: [S(-5.0, -6.1), S(5.7, -6.5), S(-3.5, -9.4)],
    fall: { x0: -9, x1: 9, y0: 0, y1: 8, z0: -12, z1: -1 },
  },
  beach: {
    // Autumn's beach spots are at the far sides (seen on a phone held sideways); these were probed in the upright
    // view too: on the sand, on screen, clear of friends' spots and the umbrella (scripts/seasons.mjs).
    trees: [[-6.6, -7.2, 1.15]],
    mids: [[3.5, -6.0, 0.7], [-5.6, -3.2, 0.8]],
    smalls: [S(0, -5.0), S(6.0, -3.0)],
    ground: [S(-5.8, -5.6)],
    // Flat snow can lie where friends walk by; flowers there would sit under them.
    snowOnly: [S(-2.2, -5.9), S(1.4, -6.0)],
    fall: { x0: -9, x1: 9, y0: 0, y1: 7, z0: -10, z1: -1 },
  },
  boat: {
    trees: [],
    mids: [[-0.8, -8.9, 0.55]],
    smalls: [S(-1.5, -8.4), S(1.9, -8.8), S(-4.0, -0.6)],
    ground: [],
    fall: { x0: -6, x1: 6, y0: 0, y1: 8, z0: -12, z1: 0 },
  },
  room: {
    // Between the lamp and the plant, the one free corner a phone held upright still shows.
    trees: [[3.15, -7.35, 0.7]],
    mids: [],
    smalls: [S(2.85, -6.35)],
    ground: [],
    fall: null,
    indoor: true,
  },
  city: {
    trees: [],
    mids: [[5.0, -12.3, 0.9], [-4.6, -12.5, 0.8]],
    smalls: [S(-1.4, -12.3), S(1.9, -12.4)],
    ground: [S(-5.5, -3.7), S(6.6, -3.6), S(-0.8, -12.6)],
    fall: { x0: -11, x1: 11, y0: 0, y1: 8, z0: -13, z1: -1 },
  },
};

/** A soft vertical gradient for the sky: top, middle, bottom. */
function skyTex(top: string, mid: string, bottom: string): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 16;
  cv.height = 512;
  const c = cv.getContext("2d")!;
  const g = c.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, top);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(0, 0, 16, 512);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Dresses a place for winter or spring. Call before its solids are used (they join them). Returns what it added. */
export function dressLook(p: PlaceScene, look: Look): { props: number; flurry: Flurry | null } {
  const L = LAYOUT[p.id];
  const lines = LOOK_LINES[look];
  let props = 0;
  const add = (o: THREE.Group, x: number, z: number, r: number, yaw = 0) => {
    // One draw call per material per prop, not one per part (batch.ts).
    mergeByMaterial(o);
    o.position.set(x, 0, z);
    o.rotation.y = yaw;
    o.userData.lines = lines;
    p.group.add(o);
    p.solids.push({ x, z, r });
    props++;
  };
  const winter = look === "winter";
  // Indoors in spring, a big patch of flowers stands where the tree would be.
  for (const [x, z, s] of L.trees) add(winter ? snowyPine(s, !!L.indoor) : L.indoor ? flowerPatch(11, 5) : blossomTree(s), x, z, (winter ? 0.85 : 0.6) * s);
  L.mids.forEach(([x, z, s], i) => (winter ? add(snowman(s), x, z, 0.42 * s, -0.3 + hash(i, 1) * 0.6) : add(flowerPatch(7, i + 1), x, z, 0.35)));
  const wraps: [string, string][] = [
    ["#ff7aa8", "#fff3a8"],
    ["#8fd8ff", "#ff5c8a"],
    ["#b48cff", "#ffffff"],
  ];
  L.smalls.forEach(({ x, z }, i) => (winter ? add(present(0.36 + hash(i, 2) * 0.14, ...wraps[i % 3]), x, z, 0.3, hash(i, 3)) : add(flowerPatch(5, i + 7), x, z, 0.3)));
  [...L.ground, ...(winter ? (L.snowOnly ?? []) : [])].forEach(({ x, z }, i) => {
    if (winter) {
      const patch = snowPatch(0.7 + hash(i, 4) * 0.4, i);
      patch.position.set(x, 0.006, z);
      p.group.add(patch);
    } else {
      const f = flowerPatch(4, i + 13);
      mergeByMaterial(f);
      f.position.set(x, 0, z);
      f.userData.lines = lines;
      p.group.add(f);
      props++;
    }
  });
  // The sky, haze and soft fill light of the season (the stage reads these; see scene.ts setPlace).
  if (!L.indoor) {
    p.sky = winter ? skyTex("#bcd6f2", "#e4eefa", "#f6f9ff") : skyTex("#a9dcff", "#ffe3f0", "#fff6e8");
    p.fog = winter ? new THREE.Fog("#eef4fb", 18, 44) : new THREE.Fog("#fff0f6", 22, 52);
  }
  p.light = winter ? ["#eef4ff", "#ffffff"] : ["#ffffff", "#e6f8d8"];
  let flurry: Flurry | null = null;
  const anims: ((t: number, dt: number) => void)[] = [];
  if (L.fall) {
    flurry = new Flurry(winter ? "snow" : "petals", L.fall, winter ? 140 : 70);
    p.group.add(flurry.mesh);
    const f = flurry;
    anims.push((t, dt) => f.step(dt, t));
  }
  if (!winter && !L.indoor) {
    // Butterflies loop lazily round the middle of the place.
    const colors = ["#ffd24d", "#8fd8ff", "#ff9ac4"];
    colors.forEach((c, i) => {
      const b = butterfly(c);
      p.group.add(b.obj);
      const cx = (i - 1) * 3.2;
      anims.push((t) => {
        const a = t * (0.35 + i * 0.07) + i * 2;
        b.obj.position.set(cx + Math.sin(a) * 1.6, 1.4 + Math.sin(a * 2.3) * 0.35, -5.5 + Math.cos(a) * 1.2);
        b.obj.rotation.z = -a;
        const flap = Math.sin(t * 16 + i) * 0.9;
        b.left.rotation.y = flap;
        b.right.rotation.y = -flap;
      });
    });
  }
  if (anims.length) {
    const base = p.update;
    p.update = (dt, t) => {
      base(dt, t);
      for (const a of anims) a(t, dt);
    };
  }
  return { props, flurry };
}

// ---- the island ------------------------------------------------------------------------

/**
 * Squishy Island in winter or spring, where autumn puts its trees: snowy pines and falling snow, or blossom trees,
 * flowers and drifting petals, with the season's sky. `groundAt(r)` is the grass height at a distance from the
 * middle. Returns the per-frame update. A tree or a present at a time (see slices.ts).
 */
export function* islandLookSteps(scene: THREE.Scene, groundAt: (r: number) => number, look: Look): Steps<(dt: number, t: number) => void> {
  const winter = look === "winter";
  const g = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    yield;
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const r = i % 2 ? 4.9 : 5.15;
    const s = 0.42 + (i % 3) * 0.05;
    const t = winter ? snowyPine(s * 1.15) : blossomTree(s * 1.1);
    mergeByMaterial(t);
    t.position.set(Math.sin(a) * r, groundAt(r) - 0.02, Math.cos(a) * r);
    t.rotation.y = a;
    g.add(t);
  }
  for (let i = 0; i < 6; i++) {
    yield;
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const r = 2.3 + (i % 2) * 0.4;
    const o = winter ? present(0.28, ["#ff7aa8", "#8fd8ff", "#b48cff"][i % 3], "#fff3a8") : flowerPatch(5, i + 20);
    mergeByMaterial(o);
    o.position.set(Math.sin(a) * r, groundAt(r) - 0.01, Math.cos(a) * r);
    o.rotation.y = a * 2;
    g.add(o);
  }
  scene.add(g);
  scene.background = winter ? skyTex("#bcd6f2", "#e4eefa", "#f6f9ff") : skyTex("#a9dcff", "#ffe3f0", "#fff6e8");
  scene.fog = winter ? new THREE.Fog("#eef4fb", 30, 70) : new THREE.Fog("#fff0f6", 30, 70);
  const f = new Flurry(winter ? "snow" : "petals", { x0: -7, x1: 7, y0: 0.4, y1: 8, z0: -7, z1: 7 }, winter ? 160 : 70);
  scene.add(f.mesh);
  return (dt, t) => f.step(dt, t);
}
