// Visual regression: renders fixed scenes with time and randomness pinned, so the same code gives the same pixels,
// and compares them with the stored goldens in bench/golden. Fails when more than 0.5% of pixels changed by more
// than a small tolerance. After an intended look change, run with --update and commit the new goldens.
//
//   npm run build && node scripts/visual.mjs [--update] [--flags name:off]
//
// Note: every new three.js object takes a random number for its id, so a change that adds objects shifts the
// seeded random sequence and friends wander to other spots. Then compare the scene with the switch off and on
// (e.g. --flags contactShadows:off) before updating the goldens.

import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const update = process.argv.includes("--update");
const flags = process.argv.includes("--flags") ? process.argv[process.argv.indexOf("--flags") + 1] : "";
const PORT = 5189;
const DIR = "bench/golden";
mkdirSync(DIR, { recursive: true });
mkdirSync("bench/shots", { recursive: true });

const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort"], { stdio: ["ignore", "pipe", "inherit"] });
process.on("exit", () => server.kill());
await new Promise((ok, fail) => {
  server.stdout.on("data", (d) => /Local/.test(String(d)) && ok());
  setTimeout(() => fail(new Error("preview did not start")), 20000);
});

const SCENES = [
  { name: "winter", date: "2027-01-15T12:00:00", query: "?poster" },
  { name: "spring", date: "2027-04-15T12:00:00", query: "?poster" },
  { name: "summer", date: "2027-07-15T12:00:00", query: "?poster" },
  { name: "autumn", date: "2026-11-10T12:00:00", query: "?poster" },
  { name: "halloween", date: "2026-10-31T12:00:00", query: "?poster" },
];

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });

/** Renders a scene to raw RGBA pixels, with the clock and Math.random pinned. */
async function render(scene) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    let s = 12345;
    Math.random = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  });
  // Time stands still until we step it, so loading speed never changes what is on screen.
  await page.clock.install({ time: new Date(scene.date) });
  await page.clock.pauseAt(new Date(scene.date));
  // Background prewarm builds other places as compiles finish, which shifts the shared random numbers: keep it out
  // so only real look changes move pixels.
  await page.goto(`http://localhost:${PORT}/${scene.query}&flags=prewarm:off${flags ? `,${flags}` : ""}`);
  await page.waitForLoadState("networkidle");
  // Step the game forward in fixed slices of fake time so every run sees the same frames.
  for (let i = 0; i < 120; i++) await page.clock.runFor(1000 / 30);
  const png = await page.screenshot();
  await page.close();
  return { png, errors };
}

/** Decodes two PNGs in a page and counts pixels that differ by more than `tol` in any channel. */
async function diff(a, b) {
  const page = await browser.newPage();
  const r = await page.evaluate(
    async ([a, b]) => {
      const load = async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = new OffscreenCanvas(img.width, img.height);
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0);
        return { w: img.width, h: img.height, d: g.getImageData(0, 0, img.width, img.height).data };
      };
      const x = await load(a);
      const y = await load(b);
      if (x.w !== y.w || x.h !== y.h) return { size: true, changed: 1 };
      let n = 0;
      for (let i = 0; i < x.d.length; i += 4) {
        if (Math.abs(x.d[i] - y.d[i]) > 12 || Math.abs(x.d[i + 1] - y.d[i + 1]) > 12 || Math.abs(x.d[i + 2] - y.d[i + 2]) > 12) n++;
      }
      return { size: false, changed: n / (x.w * x.h) };
    },
    [a.toString("base64"), b.toString("base64")],
  );
  await page.close();
  return r;
}

let failed = false;
for (const scene of SCENES) {
  const { png, errors } = await render(scene);
  writeFileSync(`bench/shots/visual-${scene.name}.png`, png);
  const golden = `${DIR}/${scene.name}.png`;
  if (errors.length) {
    failed = true;
    console.log(`${scene.name}: page errors\n${errors.join("\n")}`);
    continue;
  }
  if (update || !existsSync(golden)) {
    writeFileSync(golden, png);
    console.log(`${scene.name}: golden written`);
    continue;
  }
  const r = await diff(png, readFileSync(golden));
  const pct = (r.changed * 100).toFixed(2);
  const bad = r.size || r.changed > 0.005;
  if (bad) failed = true;
  console.log(`${scene.name}: ${pct}% of pixels changed ${bad ? "FAIL" : "ok"}`);
}
await browser.close();
process.exit(failed ? 1 : 0);
