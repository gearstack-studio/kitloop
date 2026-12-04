import { createRequire } from "node:module";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { DB_NAME, SERVER_DIR, e2eDatabaseUrl } from "../support/env";
import { activeLoans, api, evidence, futureLocal, login, pendingQueue } from "../support/helpers";

// FEAT-06 inventory summary (FR-17, BR-05): STS TS-17-05 in docs/sprints/sprint-3/sprint-3-contracts.md §4.
// Earlier specs leave other assets with Custodian A, so the journey checks the change in each count (AC-17-3) and that the
// panel always equals GET /api/inventory/summary. A dedicated asset with a PENDING request from Borrower A is inserted
// directly (as in spec 13), so the CR-01 quota state left by earlier specs cannot interfere.
test.describe.configure({ mode: "serial" });

const ASSET = { assetId: "KL-S3-SUM-001", name: "Summary journey light" } as const;
type Counts = { total: number; available: number; checkedOut: number; retired: number };
let before: Counts;

const summaryPanel = (page: Page) => page.getByRole("region", { name: "Inventory summary" });
async function shown(page: Page): Promise<Counts> {
  const value = async (label: string) => Number(await summaryPanel(page).getByRole("term").filter({ hasText: new RegExp(`^${label}$`) })
    .locator("xpath=following-sibling::dd[1]").textContent());
  return { total: await value("Total"), available: await value("Available"), checkedOut: await value("Checked out"), retired: await value("Retired") };
}
async function expectPanelMatchesApi(page: Page) {
  await expect(async () => expect(await shown(page)).toEqual((await api(page, "GET", "/inventory/summary")).body)).toPass();
}

test.beforeAll(async () => {
  const { PrismaClient } = createRequire(path.join(SERVER_DIR, "package.json"))("@prisma/client");
  const prisma = new PrismaClient({ datasourceUrl: e2eDatabaseUrl() });
  try {
    const [{ db }] = (await prisma.$queryRawUnsafe("select current_database() as db")) as Array<{ db: string }>;
    if (db !== DB_NAME || !/^kitloop_e2e_/.test(db)) throw new Error(`Refusing to add summary-journey fixtures to "${db}"`);
    if (await prisma.asset.findUnique({ where: { assetId: ASSET.assetId } })) return;
    const custodian = await prisma.user.findUniqueOrThrow({ where: { username: "e2e.custodian.a" } });
    const borrower = await prisma.user.findUniqueOrThrow({ where: { username: "e2e.borrower.a" } });
    await prisma.asset.create({ data: { ...ASSET, category: "Lighting", description: "Synthetic e2e fixture: spec 15 inventory summary",
      custodianAssets: { create: { custodianId: custodian.id } } } });
    await prisma.borrowRequest.create({ data: { borrowerId: borrower.id, assetId: ASSET.assetId, status: "PENDING" } });
  } finally {
    await prisma.$disconnect();
  }
});

test.describe("Sprint 3 inventory summary journey (TS-17-05)", () => {
  test("1. Custodian A sees the four counts; they equal the API and the sum invariant holds", async ({ page }, testInfo) => {
    await login(page, "custodianA");
    await expect(summaryPanel(page)).toBeVisible();
    await expectPanelMatchesApi(page);
    before = await shown(page);
    expect(before.total).toBe(before.available + before.checkedOut + before.retired);
    await evidence(page, testInfo, "custodian-inventory-summary");
  });

  test("2. Checking the asset out moves one asset from Available to Checked out", async ({ page }) => {
    await login(page, "custodianA");
    const form = pendingQueue(page).getByRole("article").filter({ hasText: ASSET.assetId });
    await form.getByLabel(`Due date for ${ASSET.assetId}`).fill(futureLocal(7));
    await form.getByRole("button", { name: "Check out" }).click();
    await expect(page.getByText("Checkout recorded. Request CHECKED_OUT and active loan created.")).toBeVisible();
    await expect(async () => expect(await shown(page))
      .toEqual({ ...before, available: before.available - 1, checkedOut: before.checkedOut + 1 })).toPass();
    await expectPanelMatchesApi(page);
  });

  test("3. Returning it moves the asset back; the counts equal the starting counts", async ({ page }, testInfo) => {
    await login(page, "custodianA");
    const record = activeLoans(page).getByRole("article").filter({ hasText: ASSET.assetId });
    await record.getByRole("button", { name: `Return ${ASSET.name}, ${ASSET.assetId}` }).click();
    await record.getByRole("button", { name: `Confirm return of ${ASSET.name}, ${ASSET.assetId}` }).click();
    await expect(page.getByRole("status").filter({ hasText: "Return recorded" })).toBeVisible();
    await expect(async () => expect(await shown(page)).toEqual(before)).toPass();
    await expectPanelMatchesApi(page);
    await evidence(page, testInfo, "custodian-summary-after-return");
  });

  test("4. Borrowers see no summary panel, and the summary API is 403 for them", async ({ page }) => {
    await login(page, "borrowerA");
    await expect(page.getByRole("region", { name: "Equipment catalog" })).toBeVisible();
    await expect(summaryPanel(page)).toHaveCount(0);
    expect((await api(page, "GET", "/inventory/summary")).status).toBe(403);
  });
});
