// TEMPORARY, untracked: renders Final Delivery diagrams (.mmd) to PNG with mermaid in headless Chromium.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
const dir = process.argv[2];
const only = process.argv[3];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1800, height: 1200 }, deviceScaleFactor: 2 });
await page.setContent(`<html><body style="margin:0;background:#fff"><div id="out" style="display:inline-block;padding:12px;background:#fff"></div>
<script type="module">import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs";
mermaid.initialize({ startOnLoad: false, theme: "neutral", flowchart: { useMaxWidth: false }, er: { useMaxWidth: false }, sequence: { useMaxWidth: false }, state: { useMaxWidth: false } });
window.draw = async (src) => { try { const { svg } = await mermaid.render("g" + Date.now(), src); document.getElementById("out").innerHTML = svg; return "ok"; } catch (e) { return "ERR " + e.message; } };
window.ready = true;</script></body></html>`);
await page.waitForFunction(() => window.ready === true, null, { timeout: 30000 });
for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".mmd") && (!only || n.startsWith(only)))) {
  const src = fs.readFileSync(path.join(dir, f), "utf8");
  const result = await page.evaluate((s) => window.draw(s), src);
  console.log(f, result);
  if (result === "ok") await page.locator("#out").screenshot({ path: path.join(dir, f.replace(/\.mmd$/, ".png")) });
}
await browser.close();
