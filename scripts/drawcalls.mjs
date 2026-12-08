// Draw calls and triangles per place: travels to each open place and reads renderer.info after it settles.
//
//   npm run build && node scripts/drawcalls.mjs [--flags batching:off]

import { createRequire } from "node:module";
import { spawn } from "node:child_process";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const flags = process.argv.includes("--flags") ? process.argv[process.argv.indexOf("--flags") + 1] : "";
const PORT = 5188;

const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort"], { stdio: ["ignore", "pipe", "inherit"] });
process.on("exit", () => server.kill());
await new Promise((ok, fail) => {
  server.stdout.on("data", (d) => /Local/.test(String(d)) && ok());
  setTimeout(() => fail(new Error("preview did not start")), 20000);
});

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.clock.install({ time: new Date("2027-03-10T12:00:00") });
await page.goto(`http://localhost:${PORT}/?poster${flags ? `&flags=${flags}` : ""}`);
await page.waitForFunction(() => window.__frames && window.__frames.report().frames > 20, null, { timeout: 90000 });
const ids = await page.evaluate(() => {
  document.querySelector(".places-btn")?.click();
  return [...document.querySelectorAll(".places button:not(.locked)")].map((b) => b.dataset.id);
});
await page.keyboard.press("Escape");
const out = {};
for (const id of ids) {
  await page.evaluate(() => document.querySelector(".places-btn")?.click());
  await page.waitForTimeout(300);
  await page.evaluate((pid) => document.querySelector(`.places button[data-id="${pid}"]`)?.click(), id);
  await page.waitForTimeout(1500);
  out[id] = await page.evaluate(() => window.__draws());
}
console.log(JSON.stringify({ flags, places: out, errors: errors.length }));
await browser.close();
process.exit(errors.length ? 1 : 0);
