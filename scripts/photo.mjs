// Photo mode check: starts a game with one squishy (tutorial done), presses Play, takes a photo and checks a real
// picture came back with no errors. Saves bench/shots/photo.png.
//
//   npm run build && node scripts/photo.mjs

import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const PORT = 5187;
mkdirSync("bench/shots", { recursive: true });

const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort"], { stdio: ["ignore", "pipe", "inherit"] });
process.on("exit", () => server.kill());
await new Promise((ok, fail) => {
  server.stdout.on("data", (d) => /Local/.test(String(d)) && ok());
  setTimeout(() => fail(new Error("preview did not start")), 20000);
});

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: Number(process.env.W ?? 390), height: 844 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
await page.addInitScript(() => {
  const save = { v: 7, sound: false, love: 0, boxes: 0, tutorial: "done", owned: { "bao-rosy-matte": { got: Date.now(), mood: "bouncy" } }, active: "bao-rosy-matte", place: "room", seen: ["care", "keep"] };
  if (!localStorage.getItem("squishycloset.save")) localStorage.setItem("squishycloset.save", JSON.stringify(save));
});
await page.goto(`http://localhost:${PORT}/${process.env.FLAGS ? `?flags=${process.env.FLAGS}` : ""}`);
await page.waitForSelector(".play", { timeout: 90000 });
await page.evaluate(() => document.querySelector(".play").click());
await page.waitForTimeout(2500);
await page.evaluate(() => document.querySelectorAll(".modal.on .close, .sheet.on .close").forEach((b) => b.click()));
await page.waitForSelector(".photo-btn:not([hidden])", { timeout: 30000 });
await page.evaluate(() => document.querySelector(".photo-btn").click());
await page.waitForSelector(".photo-view img", { timeout: 10000 });
const size = await page.evaluate(() => document.querySelector(".photo-view img").src.length);
await page.waitForTimeout(600);
await page.screenshot({ path: "bench/shots/photo.png" });
await page.evaluate(() => document.querySelector(".photo-view .close").click());
await page.waitForTimeout(300);
await page.screenshot({ path: "bench/shots/closet.png" });
await page.evaluate(() => document.querySelector(".photo-btn").click());
await page.waitForSelector(".photo-view img");
await page.evaluate(() => document.querySelector(".photo-view .close").click());
const gone = await page.evaluate(() => !document.querySelector(".photo-view"));
console.log(JSON.stringify({ photoBytes: size, closed: gone, errors }));
await browser.close();
process.exit(errors.length || size < 20000 || !gone ? 1 : 0);
