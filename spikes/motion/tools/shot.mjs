import { chromium } from "playwright-core"; import { homedir } from "node:os"; import http from "node:http"; import { readFileSync } from "node:fs"; import { extname, join } from "node:path";
const root = process.argv[2], out = process.argv[3];
const types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".ttf": "font/ttf", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".png": "image/png" };
const srv = http.createServer((q, r) => { try { const p = join(root, decodeURIComponent(q.url.split("?")[0] === "/" ? "/index.html" : q.url.split("?")[0])); r.writeHead(200, { "content-type": types[extname(p)] || "application/octet-stream" }); r.end(readFileSync(p)); } catch { r.writeHead(404); r.end(); } }).listen(0);
const b = await chromium.launch({ executablePath: `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell` });
const page = await b.newPage({ viewport: { width: 1280, height: 1500 } });
page.on("console", (m) => m.type() === "error" && console.log("console:", m.text())); page.on("pageerror", (e) => console.log("pageerror:", e.message));
await page.goto(`http://localhost:${srv.address().port}/`); await page.waitForTimeout(2500);
for (const step of process.argv.slice(4)) { await page.evaluate(step); await page.waitForTimeout(1200); }
await page.screenshot({ path: out, fullPage: true }); await b.close(); srv.close();
