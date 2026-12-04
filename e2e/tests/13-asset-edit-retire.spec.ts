import { createRequire } from "node:module";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { DB_NAME, SERVER_DIR, e2eDatabaseUrl } from "../support/env";
import { api, card, catalog, evidence, login, myRequests } from "../support/helpers";

// FEAT-07 edit and retire (FR-15, BR-13): STS TS-15-08 in docs/sprints/sprint-3/sprint-3-contracts.md §2.
// A dedicated asset assigned to Custodian A, with a PENDING request from Borrower A inserted directly (so the CR-01 quota
// state left by earlier specs cannot interfere). Real React client, real Express API, isolated e2e PostgreSQL database.
test.describe.configure({ mode: "serial" });

const ASSET = { assetId: "KL-S3-RET-001", name: "Retire journey recorder" } as const;
const EDITED = "Retire journey field recorder";
const inventory = (page: import("@playwright/test").Page) => page.getByRole("region", { name: "My inventory" });

test.beforeAll(async () => {
  const { PrismaClient } = createRequire(path.join(SERVER_DIR, "package.json"))("@prisma/client");
  const prisma = new PrismaClient({ datasourceUrl: e2eDatabaseUrl() });
  try {
    const [{ db }] = (await prisma.$queryRawUnsafe("select current_database() as db")) as Array<{ db: string }>;
    if (db !== DB_NAME || !/^kitloop_e2e_/.test(db)) throw new Error(`Refusing to add retire-journey fixtures to "${db}"`);
    if (await prisma.asset.findUnique({ where: { assetId: ASSET.assetId } })) return;
    const custodian = await prisma.user.findUniqueOrThrow({ where: { username: "e2e.custodian.a" } });
    const borrower = await prisma.user.findUniqueOrThrow({ where: { username: "e2e.borrower.a" } });
    await prisma.asset.create({ data: { ...ASSET, category: "Audio", description: "Synthetic e2e fixture: spec 13 edit and retire",
      custodianAssets: { create: { custodianId: custodian.id } } } });
    await prisma.borrowRequest.create({ data: { borrowerId: borrower.id, assetId: ASSET.assetId, status: "PENDING" } });
  } finally {
    await prisma.$disconnect();
  }
});

test.describe("Sprint 3 edit and retire journey (TS-15-08)", () => {
  test("1. Borrower A sees the asset in the catalog and the request PENDING", async ({ page }) => {
    await login(page, "borrowerA");
    await expect(card(page, ASSET.assetId)).toContainText(ASSET.name);
    await page.goto("/requests");
    await expect(myRequests(page).getByRole("article").filter({ hasText: ASSET.assetId })).toContainText("PENDING");
  });

  test("2. Custodian A edits the name in My inventory; the catalog shows the new name", async ({ page }, testInfo) => {
    await login(page, "custodianA");
    await inventory(page).getByRole("button", { name: `Edit details for ${ASSET.name}, ${ASSET.assetId}` }).click();
    const form = page.getByRole("form", { name: `Edit ${ASSET.name}, ${ASSET.assetId}` });
    await form.getByLabel("Name").fill(EDITED);
    await form.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toContainText(`Saved ${ASSET.assetId} ${EDITED}`);
    await expect(inventory(page).getByText(`${EDITED} · Available`)).toBeVisible();
    await expect(card(page, ASSET.assetId)).toContainText(EDITED);
    await evidence(page, testInfo, "custodian-asset-edited");
  });

  test("3. Custodian A retires it with confirmation; the pending request is declined and it leaves the catalog", async ({ page }, testInfo) => {
    await login(page, "custodianA");
    await inventory(page).getByRole("button", { name: `Retire ${EDITED}, ${ASSET.assetId}` }).click();
    await page.getByRole("button", { name: `Confirm retirement of ${EDITED}, ${ASSET.assetId}` }).click();
    await expect(page.getByRole("status").filter({ hasText: "Retired" }))
      .toHaveText(`Retired ${ASSET.assetId} ${EDITED}. It is no longer borrowable; 1 pending request was declined.`);
    await expect(inventory(page).getByText(`${EDITED} · Retired`)).toBeVisible();
    await expect(catalog(page).getByRole("article").filter({ hasText: ASSET.assetId })).toHaveCount(0);
    await evidence(page, testInfo, "custodian-asset-retired");
  });

  test("4. Borrower A no longer sees it in the catalog, the request shows DECLINED (Equipment retired), and a new request is 409", async ({ page }, testInfo) => {
    await login(page, "borrowerA");
    await expect(catalog(page).getByRole("article").filter({ hasText: ASSET.assetId })).toHaveCount(0);
    await page.goto("/requests");
    const record = myRequests(page).getByRole("article").filter({ hasText: ASSET.assetId });
    await expect(record).toContainText("DECLINED");
    await expect(record).toContainText("Reason: Equipment retired");
    const attempt = await api(page, "POST", "/requests", { assetId: ASSET.assetId });
    expect(attempt.status).toBe(409);
    expect((attempt.body as { error: { code: string } }).error.code).toBe("ASSET_UNAVAILABLE");
    await evidence(page, testInfo, "borrower-retired-request-declined");
  });

  test("5. A repeated retire is 409 ASSET_ALREADY_RETIRED; a borrower retire is 403", async ({ page, browser }) => {
    await login(page, "custodianA");
    const again = await api(page, "POST", `/assets/${ASSET.assetId}/retire`);
    expect(again.status).toBe(409);
    expect((again.body as { error: { code: string } }).error.code).toBe("ASSET_ALREADY_RETIRED");
    const context = await browser.newContext();
    const borrower = await context.newPage();
    await login(borrower, "borrowerB");
    expect((await api(borrower, "POST", `/assets/${ASSET.assetId}/retire`)).status).toBe(403);
    await context.close();
  });
});
