// TEMPORARY, untracked: captures Part A screenshots and raw API responses on the final release R, local build, synthetic fixture.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { expect, test, type Page, type Locator } from "@playwright/test";
import { API_BASE, DB_NAME, SERVER_DIR, e2eDatabaseUrl } from "../support/env";
import { activeLoans, api, card, catalog, futureLocal, login, myLoans, myRequests, pendingQueue } from "../support/helpers";

test.describe.configure({ mode: "serial" });
const OUT = process.env.CAPTURE_DIR!;
const LOG = path.join(OUT, "api-evidence.jsonl");
const inventory = (p: Page) => p.getByRole("region", { name: "My inventory" });
const summary = (p: Page) => p.getByRole("region", { name: "Inventory summary" });
async function shotPage(page: Page, name: string) { await page.screenshot({ path: path.join(OUT, `${name}.png`) }); }
async function shot(target: Locator, name: string) { await target.screenshot({ path: path.join(OUT, `${name}.png`) }); }
function record(id: string, who: string, method: string, url: string, status: number, body: unknown) {
  fs.appendFileSync(LOG, JSON.stringify({ id, at: new Date().toISOString(), who, method, url, status, body }) + "\n");
}
const DAY = 86_400_000;
let loanId = "";

test.beforeAll(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(LOG, "");
  const { PrismaClient } = createRequire(path.join(SERVER_DIR, "package.json"))("@prisma/client");
  const prisma = new PrismaClient({ datasourceUrl: e2eDatabaseUrl() });
  try {
    const [{ db }] = (await prisma.$queryRawUnsafe("select current_database() as db")) as Array<{ db: string }>;
    if (db !== DB_NAME || !/^kitloop_e2e_/.test(db)) throw new Error(`Refusing to add fixtures to "${db}"`);
    // Same method as spec 12 (TS-13-05): an overdue loan needs a past due date, which the API never accepts at checkout.
    const custodian = await prisma.user.findUniqueOrThrow({ where: { username: "e2e.custodian.a" } });
    const borrower = await prisma.user.findUniqueOrThrow({ where: { username: "e2e.borrower.a" } });
    const now = Date.now();
    await prisma.asset.create({ data: { assetId: "KL-DEMO-OVD-1", name: "Demo overdue projector", category: "Projector",
      description: "Synthetic capture fixture: overdue", custodianAssets: { create: { custodianId: custodian.id } } } });
    const request = await prisma.borrowRequest.create({ data: { borrowerId: borrower.id, assetId: "KL-DEMO-OVD-1",
      status: "CHECKED_OUT", submittedAt: new Date(now - 11 * DAY) } });
    await prisma.loan.create({ data: { requestId: request.id, assetId: "KL-DEMO-OVD-1", borrowerId: borrower.id,
      checkoutCustodianId: custodian.id, checkedOutAt: new Date(now - 10 * DAY), dueAt: new Date(now - 3 * DAY) } });
  } finally { await prisma.$disconnect(); }
});

test("A-11 anonymous requests are 401", async ({ request }) => {
  for (const p of ["/inventory/summary", "/loans/mine", "/assets"]) {
    const r = await request.get(`${API_BASE}${p}`);
    record("A-11", "anonymous", "GET", `/api${p}`, r.status(), await r.json().catch(() => null));
    expect(r.status()).toBe(401);
  }
});

test("A-06 borrower catalog, search and filter", async ({ page }) => {
  await login(page, "borrowerA");
  await shot(catalog(page), "A-06a-catalog-initial");
  await catalog(page).getByRole("searchbox", { name: "Search equipment" }).fill("camera");
  await page.waitForTimeout(800);
  await shot(catalog(page), "A-06b-catalog-search-camera");
  const r = await api(page, "GET", "/assets?q=camera");
  record("A-06", "e2e.borrower.a", "GET", "/api/assets?q=camera", r.status, r.body);
});

test("A-10a custodian summary before", async ({ page }) => {
  await login(page, "custodianA");
  await expect(summary(page)).toBeVisible();
  await page.waitForTimeout(500);
  await shot(summary(page), "A-10a-summary-before");
  const r = await api(page, "GET", "/inventory/summary");
  record("A-10a", "e2e.custodian.a", "GET", "/api/inventory/summary", r.status, r.body);
});

test("A-07 request and checkout", async ({ page, browser }) => {
  await login(page, "borrowerA");
  await card(page, "KL-CAM-001").getByRole("button", { name: /Request to borrow .*KL-CAM-001/ }).click();
  await page.getByRole("button", { name: "Submit request" }).click();
  await expect(page.getByText("Borrow request submitted with PENDING status.")).toBeVisible();
  await shot(myRequests(page), "A-07a-borrower-request-pending");
  const c = await browser.newPage();
  await login(c, "custodianA");
  const form = pendingQueue(c).getByRole("article").filter({ hasText: "KL-CAM-001" });
  await form.getByLabel("Due date for KL-CAM-001").fill(futureLocal(7));
  await shot(form, "A-07b-custodian-checkout-form");
  await form.getByRole("button", { name: "Check out" }).click();
  await expect(c.getByText("Checkout recorded. Request CHECKED_OUT and active loan created.")).toBeVisible();
  await shot(activeLoans(c), "A-07c-custodian-active-loans");
  const active = (await api(c, "GET", "/loans/active")).body as Array<{ id: string; assetId: string }>;
  loanId = active.find((l) => l.assetId === "KL-CAM-001")!.id;
  record("A-07", "e2e.custodian.a", "GET", "/api/loans/active", 200, active);
  await page.reload();
  await shot(myLoans(page), "A-07d-borrower-my-loans-active");
  await c.close();
});

test("A-10b summary after checkout", async ({ page }) => {
  await login(page, "custodianA");
  await page.waitForTimeout(500);
  await shot(summary(page), "A-10b-summary-after-checkout");
  const r = await api(page, "GET", "/inventory/summary");
  record("A-10b", "e2e.custodian.a", "GET", "/api/inventory/summary", r.status, r.body);
});

test("A-02 retire with an active loan is refused (409), nothing changes", async ({ page }) => {
  await login(page, "custodianA");
  // The UI offers Retire only for AVAILABLE assets (Inventory.tsx); the rule itself is enforced by the API below.
  const row = inventory(page).getByRole("article").filter({ hasText: "KL-CAM-001" });
  await expect(row).toContainText("Checked out");
  await expect(row.getByRole("button", { name: /^Retire / })).toHaveCount(0);
  await shot(row, "A-02a-inventory-row-checked-out-no-retire");
  const r = await api(page, "POST", "/assets/KL-CAM-001/retire");
  record("A-02", "e2e.custodian.a", "POST", "/api/assets/KL-CAM-001/retire", r.status, r.body);
  expect(r.status).toBe(409);
  const after = await api(page, "GET", "/loans/active");
  record("A-02", "e2e.custodian.a", "GET", "/api/loans/active (after refused retire)", after.status,
    (after.body as any[]).filter((l) => l.assetId === "KL-CAM-001"));
});

test("A-04 borrower is forbidden from the custodian summary and retire (403)", async ({ page }) => {
  await login(page, "borrowerA");
  for (const [m, p] of [["GET", "/inventory/summary"], ["POST", "/assets/KL-CAM-002/retire"]] as const) {
    const r = await api(page, m, p);
    record("A-04", "e2e.borrower.a", m, `/api${p}`, r.status, r.body);
    expect(r.status).toBe(403);
  }
  await expect(summary(page)).toHaveCount(0);
});

test("A-05 borrower B cannot read or return borrower A's loan", async ({ page, browser }) => {
  await login(page, "borrowerB");
  const own = await api(page, "GET", `/loans/${loanId}`);
  record("A-05", "e2e.borrower.b", "GET", `/api/loans/${loanId}`, own.status, own.body);
  expect(own.status).toBe(404);
  const ret = await api(page, "POST", `/loans/${loanId}/return`, {});
  record("A-05", "e2e.borrower.b", "POST", `/api/loans/${loanId}/return`, ret.status, ret.body);
  const other = await browser.newPage();
  await login(other, "custodianB");
  const rb = await api(other, "POST", `/loans/${loanId}/return`, {});
  record("A-05", "e2e.custodian.b (not assigned)", "POST", `/api/loans/${loanId}/return`, rb.status, rb.body);
  await other.close();
});

test("A-08 overdue badge", async ({ page, browser }) => {
  await login(page, "borrowerA");
  const rec = myLoans(page).getByRole("article").filter({ hasText: "KL-DEMO-OVD-1" });
  await expect(rec.getByText("Overdue", { exact: true })).toBeVisible();
  await shot(myLoans(page), "A-08a-borrower-overdue-badge");
  const mine = await api(page, "GET", "/loans/mine");
  record("A-08", "e2e.borrower.a", "GET", "/api/loans/mine", mine.status, mine.body);
  const c = await browser.newPage();
  await login(c, "custodianA");
  await shot(activeLoans(c), "A-08b-custodian-active-loans-overdue-first");
  await c.close();
});

test("A-07e return, then A-02c retire succeeds, A-10c/d summary", async ({ page }) => {
  await login(page, "custodianA");
  const rec = activeLoans(page).getByRole("article").filter({ hasText: "KL-CAM-001" });
  await rec.getByRole("button", { name: /^Return .*KL-CAM-001$/ }).click();
  await rec.getByRole("button", { name: /^Confirm return of .*KL-CAM-001$/ }).click();
  const notice = page.getByRole("status").filter({ hasText: "Return recorded" });
  await expect(notice).toBeVisible();
  await shot(notice, "A-07e-return-recorded-notice");
  await page.reload();
  await page.waitForTimeout(500);
  await shot(summary(page), "A-10c-summary-after-return");
  record("A-10c", "e2e.custodian.a", "GET", "/api/inventory/summary", 200, (await api(page, "GET", "/inventory/summary")).body);
  const r = await api(page, "POST", "/assets/KL-CAM-001/retire");
  record("A-02c", "e2e.custodian.a", "POST", "/api/assets/KL-CAM-001/retire (after return)", r.status, r.body);
  expect(r.status).toBe(200);
  await page.reload();
  await page.waitForTimeout(500);
  await shot(inventory(page), "A-02c-inventory-after-retire");
  await shot(summary(page), "A-10d-summary-after-retire");
  record("A-10d", "e2e.custodian.a", "GET", "/api/inventory/summary", 200, (await api(page, "GET", "/inventory/summary")).body);
});

test("A-01 persisted returned loan read back in a new session", async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await login(page, "borrowerA");
  const returned = myLoans(page).getByRole("group", { name: /^Returned loans \(\d+\)$/ });
  await expect(returned.getByRole("article").filter({ hasText: "KL-CAM-001" })).toBeVisible();
  await shot(myLoans(page), "A-01a-borrower-returned-loan-new-session");
  const r = await api(page, "GET", `/loans/${loanId}`);
  record("A-01", "e2e.borrower.a (new browser context)", "GET", `/api/loans/${loanId}`, r.status, r.body);
  await ctx.close();
});

test("A-09 custodian adds and edits an asset", async ({ page }) => {
  await login(page, "custodianA");
  const form = page.getByRole("form", { name: "Add equipment" });
  await form.getByLabel("Asset ID").fill("kl bad id");
  await form.getByLabel("Name").fill("  Demo field recorder ");
  await form.getByLabel("Category").fill("Audio");
  await form.getByLabel("Description").fill("Synthetic capture asset");
  await form.getByRole("button", { name: "Add equipment" }).click();
  await shot(form, "A-09a-add-invalid-asset-id");
  await form.getByLabel("Asset ID").fill("KL-DEMO-NEW-1");
  await form.getByRole("button", { name: "Add equipment" }).click();
  const added = page.getByRole("status").filter({ hasText: "Added KL-DEMO-NEW-1" });
  await expect(added).toBeVisible();
  await shot(added, "A-09b-added-notice");
  const dup = await api(page, "POST", "/assets", { assetId: "KL-DEMO-NEW-1", name: "Duplicate", category: "Audio", description: "x" });
  record("A-09", "e2e.custodian.a", "POST", "/api/assets (duplicate KL-DEMO-NEW-1)", dup.status, dup.body);
  await inventory(page).getByRole("button", { name: /^Edit details for .*KL-DEMO-NEW-1$/ }).click();
  const edit = page.getByRole("form", { name: /^Edit .*KL-DEMO-NEW-1$/ });
  await edit.getByLabel("Name").fill("Demo field recorder (edited)");
  await edit.getByRole("button", { name: "Save changes" }).click();
  const saved = page.getByRole("status").filter({ hasText: "Saved" });
  await expect(saved).toBeVisible();
  await shot(saved, "A-09c-saved-notice");
  await page.reload();
  await shot(card(page, "KL-DEMO-NEW-1"), "A-09d-catalog-card-edited");
});
