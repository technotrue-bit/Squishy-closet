// Look development: open the game with ?lookdev for a neutral turntable of one squishy in every finish, under the
// game's own lights, so materials (soft glow, wetness, glitter, sheen) can be judged side by side and compared with
// real toy photos. ?lookdev&flags=sss:off shows a switch's effect; ?lookdev=wet shows them fresh from a bath.
// Nothing here runs in the game itself.

import * as THREE from "three";
import { buildStage } from "./scene";
import { CATALOG, type Finish } from "./catalog";
import { Squishy } from "./squishy";
import { hideLoading } from "./loading";

const FINISHES: Finish[] = ["matte", "shiny", "glitter", "gold", "glow"];

export function startLookdev(mode: string | null): void {
  const app = document.getElementById("app")!;
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  app.appendChild(renderer.domElement);
  const stage = buildStage(renderer);
  const scene = stage.scene;
  stage.homeBox.visible = false;
  stage.lid.visible = false;
  stage.shadow.visible = false;
  scene.background = new THREE.Color("#d9d4d8"); // neutral mid grey, a touch warm
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#cfc9cd", roughness: 0.9 }));
  scene.add(floor);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const buns: Squishy[] = [];
  FINISHES.forEach((f, i) => {
    const def = CATALOG.find((d) => d.finish === f);
    if (!def) return;
    const sq = new Squishy(def, { fx() {}, love() {}, did() {} });
    sq.autoSleep = false;
    const x = (i - (FINISHES.length - 1) / 2) * 2.5;
    sq.placeAt(new THREE.Vector3(x, 0, 0));
    if (mode === "wet") sq.setWet(1);
    scene.add(sq.group);
    buns.push(sq);
    const label = document.createElement("div");
    label.textContent = f;
    label.style.cssText = `position:fixed;bottom:12px;left:${((i + 0.5) / FINISHES.length) * 100}%;transform:translateX(-50%);font:600 14px system-ui;color:#555`;
    document.body.appendChild(label);
  });
  const bounds = { minX: -20, maxX: 20, maxY: 20, floorY: 0 };
  const fit = () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    // Keep all five in view whatever the shape of the screen.
    const wide = 14 / camera.aspect;
    camera.position.set(0, 3.2, Math.max(10, wide * 1.6));
    camera.lookAt(0, 0.6, 0);
    camera.updateProjectionMatrix();
  };
  fit();
  window.addEventListener("resize", fit);
  let last = performance.now();
  const frame = () => {
    const t = performance.now();
    const dt = Math.min(1 / 20, (t - last) / 1000);
    last = t;
    for (const sq of buns) {
      sq.update(dt, t / 1000, bounds);
      // A slow turntable: every side of every finish comes round.
      sq.group.rotation.y = (t / 1000) * 0.35;
    }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(() => {
    hideLoading();
    frame();
  });
}
