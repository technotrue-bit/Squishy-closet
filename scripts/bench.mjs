// Frame-time benchmark. Serves the built game (npm run build first), opens it at a phone size in headless Chromium,
// lets each screen settle, then reads window.__frames (src/frameStats.ts) for a fixed window and writes the numbers.
//
//   node scripts/bench.mjs [--seconds 8] [--out bench/metrics.json] [--baseline bench/baseline.json] [--flags a:off]
//
// Headless Chromium draws with a software GPU, so the absolute numbers are NOT a phone's: use them to compare a
// change against its baseline on the same machine (the gate fails if p99 gets more than 25% worse), and check
// absolute budgets on a real phone with ?flags=frameHud.

import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : dflt;
};
const seconds = Number(arg("seconds", "8"));
const out = arg("out", "bench/metrics.json");
const baseline = arg("baseline", "");
const flags = arg("flags", "");
const PORT = 5183;

const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort"], { stdio: ["ignore", "pipe", "inherit"] });
await new Promise((ok, fail) => {
  server.stdout.on("data", (d) => /Local/.test(String(d)) && ok());
  server.on("exit", (c) => fail(new Error(`preview exited ${c}`)));
  setTimeout(() => fail(new Error("preview did not start")), 20000);
});

const screens = { title: "", closet: "poster" };
const results = {};
process.on("exit", () => server.kill());
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  for (const [name, query] of Object.entries(screens)) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const q = [query, flags && `flags=${flags}`].filter(Boolean).join("&");
    await page.goto(`http://localhost:${PORT}/${q ? `?${q}` : ""}`);
    await page.waitForFunction(() => window.__frames && window.__frames.report().frames > 30, null, { timeout: 90000 });
    await page.waitForTimeout(1500); // settle: shaders compiled, first fit done
    await page.evaluate(() => window.__frames.reset());
    await page.waitForTimeout(seconds * 1000);
    results[name] = { ...(await page.evaluate(() => window.__frames.report())), cpu: await page.evaluate(() => window.__sections?.report() ?? {}), errors: errors.length };
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}

const metrics = { date: new Date().toISOString(), seconds, flags, note: "headless chromium, software GL: compare against a baseline only", screens: results };
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(metrics, null, 2));
console.log(JSON.stringify(results, null, 2));

let fail = Object.values(results).some((r) => r.errors > 0 || r.frames < 10);
if (baseline && existsSync(baseline)) {
  const base = JSON.parse(readFileSync(baseline, "utf8")).screens;
  for (const [name, r] of Object.entries(results)) {
    const b = base[name];
    if (!b) continue;
    const worse = r.p99 / b.p99;
    console.log(`${name}: p99 ${b.p99} -> ${r.p99} ms (${(worse * 100 - 100).toFixed(0)}%)`);
    if (worse > 1.25) fail = true;
  }
}
process.exit(fail ? 1 : 0);
