import { createRequire } from "node:module";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { DB_NAME, SERVER_DIR, e2eDatabaseUrl } from "../support/env";
import { activeLoans, api, evidence, login, myLoans } from "../support/helpers";

// FEAT-05 overdue (FR-13, BR-12): STS TS-13-05 in docs/sprints/sprint-3/sprint-3-contracts.md §1.
// Checkout rejects a past due date (BR-11), so the past-due loan is inserted directly into the isolated e2e database,
// on a dedicated asset assigned to Custodian A. A second, future-due loan on another asset is the negative control.
// Real React client, real Express API; the server derives `overdue` at read time.
test.describe.configure({ mode: "serial" });

const DAY = 86_400_000;
const PAST = { assetId: "KL-S3-OVD-001", name: "Overdue journey camera" } as const;
const FUTURE = { assetId: "KL-S3-OVD-002", name: "On-time journey tripod" } as const;

test.beforeAll(async () => {
  const { PrismaClient } = createRequire(path.join(SERVER_DIR, "package.json"))("@prisma/client");
  const prisma = new PrismaClient({ datasourceUrl: e2eDatabaseUrl() });
  try {
    const [{ db }] = (await prisma.$queryRawUnsafe("select current_database() as db")) as Array<{ db: string }>;
    if (db !== DB_NAME || !/^kitloop_e2e_/.test(db)) throw new Error(`Refusing to add overdue fixtures to "${db}"`);
    const custodian = await prisma.user.findUniqueOrThrow({ where: { username: "e2e.custodian.a" } });
    const borrower = await prisma.user.findUniqueOrThrow({ where: { username: "e2e.borrower.a" } });
    const now = Date.now();
    for (const [asset, checkedOutAt, dueAt] of [
      [PAST, new Date(now - 10 * DAY), new Date(now - 3 * DAY)],
      [FUTURE, new Date(now - DAY), new Date(now + 6 * DAY)],
    ] as const) {
      if (await prisma.asset.findUnique({ where: { assetId: asset.assetId } })) continue;
      await prisma.asset.create({ data: { ...asset, category: "Overdue journey", description: "Synthetic e2e fixture: spec 12 overdue",
        custodianAssets: { create: { custodianId: custodian.id } } } });
      const request = await prisma.borrowRequest.create({ data: { borrowerId: borrower.id, assetId: asset.assetId,
        status: "CHECKED_OUT", submittedAt: new Date(checkedOutAt.getTime() - DAY) } });
      await prisma.loan.create({ data: { requestId: request.id, assetId: asset.assetId, borrowerId: borrower.id,
        checkoutCustodianId: custodian.id, checkedOutAt, dueAt } });
    }
  } finally {
    await prisma.$disconnect();
  }
});

test.describe("Sprint 3 overdue visibility (TS-13-05)", () => {
  test("1. Borrower A sees the Overdue badge on the past-due loan only, with its due date", async ({ page }, testInfo) => {
    await login(page, "borrowerA");
    const active = myLoans(page).getByRole("group", { name: /^Active loans \(\d+\)$/ });
    const past = active.getByRole("article").filter({ hasText: PAST.assetId });
    const future = active.getByRole("article").filter({ hasText: FUTURE.assetId });
    await expect(past).toContainText(`${PAST.name} · Active`);
    await expect(past.getByText("Overdue", { exact: true })).toBeVisible();
    await expect(past.getByText(/^Due /)).toBeVisible();
    await expect(future.getByText("Overdue", { exact: true })).toHaveCount(0);
    const mine = (await api(page, "GET", "/loans/mine")).body as Array<{ assetId: string; overdue: boolean }>;
    expect(mine.find((loan) => loan.assetId === PAST.assetId)?.overdue).toBe(true);
    expect(mine.find((loan) => loan.assetId === FUTURE.assetId)?.overdue).toBe(false);
    await evidence(page, testInfo, "borrower-overdue-badge");
  });

  test("2. Custodian A sees the badge and the overdue loan listed before the on-time one", async ({ page }, testInfo) => {
    await login(page, "custodianA");
    const records = activeLoans(page).getByRole("article");
    const past = records.filter({ hasText: PAST.assetId });
    await expect(past.getByText("Overdue", { exact: true })).toBeVisible();
    await expect(records.filter({ hasText: FUTURE.assetId }).getByText("Overdue", { exact: true })).toHaveCount(0);
    const order = await records.evaluateAll((items) => items.map((item) => item.textContent ?? ""));
    const pastIndex = order.findIndex((text) => text.includes(PAST.assetId));
    const futureIndex = order.findIndex((text) => text.includes(FUTURE.assetId));
    expect(pastIndex).toBeGreaterThanOrEqual(0);
    expect(pastIndex).toBeLessThan(futureIndex);
    await evidence(page, testInfo, "custodian-overdue-first");
  });

  test("3. Borrower B is not shown Borrower A's overdue loan", async ({ page }) => {
    await login(page, "borrowerB");
    await expect(myLoans(page).getByRole("article").filter({ hasText: PAST.assetId })).toHaveCount(0);
    const mine = (await api(page, "GET", "/loans/mine")).body as Array<{ assetId: string }>;
    expect(mine.some((loan) => loan.assetId === PAST.assetId)).toBe(false);
  });
});
