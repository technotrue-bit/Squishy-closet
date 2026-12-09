// Plays the built game for a few seconds like a kid would: taps, a long squish, a toss, taps while it is flying
// home, with every kill switch on and then all off. Fails on any page error. Saves a screenshot per run.
//
//   npm run build && node scripts/smoke.mjs [--shots bench/shots]

import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const shots = process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : "bench/shots";
mkdirSync(shots, { recursive: true });
const PORT = 5184;

const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort"], { stdio: ["ignore", "pipe", "inherit"] });
process.on("exit", () => server.kill());
await new Promise((ok, fail) => {
  server.stdout.on("data", (d) => /Local/.test(String(d)) && ok());
  setTimeout(() => fail(new Error("preview did not start")), 20000);
});

const OFF = "hitstop:off,apexHang:off,trauma:off,inputBuffer:off,touchMagnet:off,feedbackLayers:off,soundVariation:off,voiceLimit:off,reverb:off,ambience:off,softImage:off,vignette:off,impactFrame:off,wet:off,pools:off,spatial:off,prewarm:off,photo:off,music:off,plainPokes:off,caustics:off,batching:off,oneFingerHug:off,sss:off,contactShadows:off,seasonLook:off";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let failed = false;
for (const [name, flags] of [["on", ""], ["off", OFF], ["calm", "frameHud"], ["spring", ""], ["winter", ""]]) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: false, reducedMotion: name === "calm" ? "reduce" : "no-preference" });
  // A spring and a winter day: the season's own props (and the places' own) are the things to tap.
  if (name === "spring") await page.clock.install({ time: new Date("2027-04-10T12:00:00") });
  if (name === "winter") await page.clock.install({ time: new Date("2027-01-10T12:00:00") });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // A shader that fails to compile only shows up as a console error, so those count too.
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
  await page.goto(`http://localhost:${PORT}/?poster${flags ? `&flags=${flags}` : ""}`);
  await page.waitForFunction(() => window.__frames && window.__frames.report().frames > 20, null, { timeout: 90000 });
  const cx = 195;
  const cy = 470;
  const m = page.mouse;
  // taps
  for (let i = 0; i < 3; i++) {
    await m.click(cx + i * 8, cy);
    await page.waitForTimeout(250);
  }
  // long squish
  await m.move(cx, cy);
  await m.down();
  await page.waitForTimeout(900);
  await m.up();
  await page.waitForTimeout(600);
  // toss: a fast upward drag
  await m.move(cx, cy + 40);
  await m.down();
  for (let k = 1; k <= 4; k++) await m.move(cx + k * 10, cy + 40 - k * 70);
  await m.up();
  // taps while it flies and hops home
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(400);
    await m.click(cx, cy - 20);
  }
  await page.waitForTimeout(2500);
  // Tap all over the place (props, floor, sky) for anything that answers wrongly.
  for (let y = 180; y <= 700; y += 90) for (let x = 40; x <= 350; x += 70) await m.click(x, y);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${shots}/smoke-${name}.png` });
  const r = await page.evaluate(() => window.__frames.report());
  console.log(`${name}: ${errors.length} errors, ${r.frames} frames`);
  if (errors.length) {
    failed = true;
    console.log(errors.join("\n"));
  }
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
