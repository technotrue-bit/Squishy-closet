// Every place in winter and in spring: travels to each place on a winter day and a spring day and saves a picture of
// each (bench/shots/season-<look>-<place>.png), failing on any page or console error.
//
//   npm run build && node scripts/seasons.mjs

import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const PORT = 5193;
mkdirSync("bench/shots", { recursive: true });

const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort"], { stdio: ["ignore", "pipe", "inherit"] });
process.on("exit", () => server.kill());
await new Promise((ok, fail) => {
  server.stdout.on("data", (d) => /Local/.test(String(d)) && ok());
  setTimeout(() => fail(new Error("preview did not start")), 20000);
});

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let failed = false;
for (const [look, date] of [["winter", "2027-01-15"], ["spring", "2027-04-15"]]) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
  // The normal play view (what a kid sees), started from a save with the tutorial done.
  await page.addInitScript(() => {
    const save = { v: 7, sound: false, tutorial: "done", owned: { "bao-rosy-matte": { got: Date.now(), mood: "bouncy" } }, active: "bao-rosy-matte", place: "table", seen: ["care", "keep"] };
    if (!localStorage.getItem("squishycloset.save")) localStorage.setItem("squishycloset.save", JSON.stringify(save));
  });
  await page.goto(`http://localhost:${PORT}/?date=${date}`);
  await page.waitForSelector(".play", { timeout: 90000 });
  await page.evaluate(() => document.querySelector(".play").click());
  await page.waitForFunction(() => window.__frames && window.__frames.report().frames > 20, null, { timeout: 90000 });
  const ids = await page.evaluate(() => {
    document.querySelector(".places-btn")?.click();
    return [...document.querySelectorAll(".places button:not(.locked)")].map((b) => b.dataset.id);
  });
  await page.keyboard.press("Escape");
  for (const id of ids) {
    await page.evaluate(() => document.querySelector(".places-btn")?.click());
    await page.waitForTimeout(300);
    await page.evaluate((pid) => document.querySelector(`.places button[data-id="${pid}"]`)?.click(), id);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `bench/shots/season-${look}-${id}.png` });
    const props = await page.evaluate(() => window.__seasonProps());
    const on = props.filter((q) => q.onScreen).length;
    // Snow patches lie flat (no lines on them), so only things that stand up count here.
    const tight = props.filter((q) => q.nearest < 1.0);
    console.log(`  ${look} ${id}: ${on}/${props.length} props on screen${tight.length ? `, TOO CLOSE to a friend spot: ${JSON.stringify(tight)}` : ""}`);
    if (tight.length) failed = true;
  }
  const hello = await page.evaluate(() => document.querySelector(".title .logo small")?.textContent ?? "");
  console.log(`${look}: ${ids.length} places, greeting "${hello}", ${errors.length} errors`);
  if (errors.length) {
    failed = true;
    console.log(errors.join("\n"));
  }
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
