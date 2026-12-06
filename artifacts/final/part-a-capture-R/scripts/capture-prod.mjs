// TEMPORARY, untracked: read-only, anonymous captures of the deployed final release (GET only, no sign-in, no writes).
import { chromium } from "@playwright/test";
import fs from "node:fs";
const BASE = "https://kitloop-610347790049.asia-southeast1.run.app";
const OUT = process.argv[2];
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 420 } });
const log = [];
for (const [name, p] of [["P-01-api-version", "/api/version"], ["P-03-anon-inventory-summary-401", "/api/inventory/summary"], ["P-04-anon-loans-mine-401", "/api/loans/mine"]]) {
  const r = await page.goto(BASE + p);
  log.push({ name, at: new Date().toISOString(), url: BASE + p, status: r.status(), body: await r.text() });
  await page.screenshot({ path: `${OUT}/${name}.png` });
}
await page.setViewportSize({ width: 1280, height: 800 });
const r = await page.goto(BASE + "/login");
await page.waitForTimeout(1500);
log.push({ name: "P-02-login-page", at: new Date().toISOString(), url: BASE + "/login", status: r.status() });
await page.screenshot({ path: `${OUT}/P-02-login-page.png` });
fs.writeFileSync(`${OUT}/prod-readonly.json`, JSON.stringify(log, null, 1));
await browser.close();
console.log(JSON.stringify(log));
