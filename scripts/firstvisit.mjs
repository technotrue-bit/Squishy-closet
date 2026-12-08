// First-visit hitch: travels to every open place once and records the longest frame right after each trip, with
// shader prewarm on and off. A first visit used to build the place and compile its shaders inside one frame.
//
//   npm run build && node scripts/firstvisit.mjs [--out bench/firstvisit.json]

import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const out = process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : "bench/firstvisit.json";
const PORT = 5186;

const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort"], { stdio: ["ignore", "pipe", "inherit"] });
process.on("exit", () => server.kill());
await new Promise((ok, fail) => {
  server.stdout.on("data", (d) => /Local/.test(String(d)) && ok());
  setTimeout(() => fail(new Error("preview did not start")), 20000);
});

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const results = {};
for (const [name, flags] of [["prewarm off", "prewarm:off"], ["prewarm on", ""]]) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`http://localhost:${PORT}/?poster${flags ? `&flags=${flags}` : ""}`);
  await page.waitForFunction(() => window.__frames && window.__frames.report().frames > 20, null, { timeout: 90000 });
  // Give the quiet-moment prewarm time to build every place (it does one every 1.5 s).
  await page.waitForTimeout(15000);
  const before = await page.evaluate(() => window.__programs());
  const ids = await page.evaluate(() => {
    document.querySelector(".places-btn")?.click();
    return [...document.querySelectorAll(".places button:not(.locked):not(.on)")].map((b) => b.dataset.id);
  });
  await page.keyboard.press("Escape");
  const trips = {};
  for (const id of ids) {
    await page.evaluate(() => document.querySelector(".places-btn")?.click());
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__frames.reset());
    await page.evaluate((pid) => document.querySelector(`.places button[data-id="${pid}"]`)?.click(), id);
    await page.waitForTimeout(1500);
    trips[id] = (await page.evaluate(() => window.__frames.report())).max;
  }
  const worst = Math.max(0, ...Object.values(trips));
  // Programs compiled during the trips themselves: what a first visit had to compile while playing.
  const during = (await page.evaluate(() => window.__programs())) - before;
  results[name] = { worst, programsBefore: before, compiledDuringTrips: during, trips, errors: errors.length };
  console.log(name, JSON.stringify(results[name]));
  await page.close();
}
await browser.close();
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ date: new Date().toISOString(), note: "headless chromium, software GL: longest frame (ms) within 1.5 s of arriving", results }, null, 2));
process.exit(Object.values(results).some((r) => r.errors) ? 1 : 0);
