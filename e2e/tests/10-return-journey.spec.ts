import { createRequire } from "node:module";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { DB_NAME, SERVER_DIR, e2eDatabaseUrl } from "../support/env";
import { activeLoans, api, card, evidence, futureLocal, login, myLoans, myRequests, pendingQueue } from "../support/helpers";

// Shared Sprint 2 journey: FEAT-04 TS-04R-15 (custodian return, FR-12) = FEAT-05 TS-05R-12 (borrower returned-loan
// readback, FR-11). Real React client, real Express API, isolated e2e PostgreSQL database; tests run in order.
//   Borrower A requests -> Custodian A checks out -> Custodian A returns in the UI -> the catalog shows it available ->
//   Borrower A sees it under "Returned loans" after a reload -> Borrower B sees neither the loan nor its ID.
test.describe.configure({ mode: "serial" });

// A dedicated asset assigned to Custodian A, so this spec neither depends on nor disturbs specs 01-09.
const ASSET = { assetId: "KL-S2-RET-001", name: "Return journey camera" } as const;
let loanId = "";

test.beforeAll(async () => {
  const { PrismaClient } = createRequire(path.join(SERVER_DIR, "package.json"))("@prisma/client");
  const prisma = new PrismaClient({ datasourceUrl: e2eDatabaseUrl() });
  try {
    const [{ db }] = (await prisma.$queryRawUnsafe("select current_database() as db")) as Array<{ db: string }>;
    if (db !== DB_NAME || !/^kitloop_e2e_/.test(db)) throw new Error(`Refusing to add return-journey fixtures to "${db}"`);
    const custodian = await prisma.user.findUniqueOrThrow({ where: { username: "e2e.custodian.a" } });
    await prisma.asset.upsert({
      where: { assetId: ASSET.assetId }, update: {},
      create: { ...ASSET, category: "Return journey", description: "Synthetic e2e fixture: spec 10 return journey",
        custodianAssets: { create: { custodianId: custodian.id } } },
    });
  } finally {
    await prisma.$disconnect();
  }
});

test.describe("Sprint 2 return journey (TS-04R-15 = TS-05R-12)", () => {
  test("1. Borrower A requests the asset from the catalog", async ({ page }) => {
    await login(page, "borrowerA");
    await card(page, ASSET.assetId).getByRole("button", { name: `Request to borrow ${ASSET.name}, ${ASSET.assetId}` }).click();
    await expect(page).toHaveURL(/\/requests$/);
    await expect(page.getByLabel("Available equipment")).toHaveValue(ASSET.assetId);
    await page.getByRole("button", { name: "Submit request" }).click();
    await expect(page.getByText("Borrow request submitted with PENDING status.")).toBeVisible();
    await expect(myRequests(page).getByRole("article").filter({ hasText: `${ASSET.assetId} · PENDING` })).toHaveCount(1);
  });

  test("2. Custodian A checks it out; the loan is ACTIVE", async ({ page }) => {
    await login(page, "custodianA");
    const form = pendingQueue(page).getByRole("article").filter({ hasText: ASSET.assetId });
    await form.getByLabel(`Due date for ${ASSET.assetId}`).fill(futureLocal(7));
    await form.getByRole("button", { name: "Check out" }).click();
    await expect(page.getByText("Checkout recorded. Request CHECKED_OUT and active loan created.")).toBeVisible();
    await expect(activeLoans(page).getByRole("article").filter({ hasText: ASSET.assetId })).toContainText(`${ASSET.name} · ACTIVE`);
    const active = (await api(page, "GET", "/loans/active")).body as Array<{ id: string; assetId: string }>;
    loanId = active.find((loan) => loan.assetId === ASSET.assetId)!.id;
    expect(loanId).toMatch(/^[0-9a-f-]{36}$/);
  });

  test("3. Borrower A sees it under Active loans, not Returned loans", async ({ page }) => {
    await login(page, "borrowerA");
    const activeGroup = myLoans(page).getByRole("group", { name: /^Active loans \(\d+\)$/ });
    const returnedGroup = myLoans(page).getByRole("group", { name: /^Returned loans \(\d+\)$/ });
    await expect(activeGroup.getByRole("article").filter({ hasText: ASSET.assetId })).toContainText(`${ASSET.name} · Active`);
    await expect(returnedGroup.getByRole("article").filter({ hasText: ASSET.assetId })).toHaveCount(0);
  });

  test("4. Custodian A returns it in the UI: one POST, notice with the return time, catalog available", async ({ page }, testInfo) => {
    await login(page, "custodianA");
    const posts: string[] = [];
    page.on("request", (r) => { if (r.method() === "POST" && r.url().endsWith(`/loans/${loanId}/return`)) posts.push(r.url()); });
    const record = activeLoans(page).getByRole("article").filter({ hasText: ASSET.assetId });
    await record.getByRole("button", { name: `Return ${ASSET.name}, ${ASSET.assetId}` }).click();
    await record.getByRole("button", { name: `Confirm return of ${ASSET.name}, ${ASSET.assetId}` }).click();
    const notice = page.getByRole("status").filter({ hasText: "Return recorded" });
    await expect(notice).toContainText(`Return recorded: ${ASSET.name} returned`);
    await expect(notice).toContainText("and available again.");
    expect(posts).toHaveLength(1);
    await expect(activeLoans(page).getByRole("article").filter({ hasText: ASSET.assetId })).toHaveCount(0);
    await expect(card(page, ASSET.assetId).getByText("Available", { exact: true })).toBeVisible();
    // The custodian detail records who returned it (FEAT-04 AC-04R-11).
    const detail = (await api(page, "GET", `/loans/${loanId}`)).body;
    expect(detail).toMatchObject({ status: "RETURNED", returnCustodian: { username: "e2e.custodian.a" } });
    await evidence(page, testInfo, "custodian-return-recorded");
  });

  test("5. After a reload Borrower A sees it under Returned loans with the return time and no person name", async ({ page }, testInfo) => {
    await login(page, "borrowerA");
    await page.reload();
    const returnedGroup = myLoans(page).getByRole("group", { name: /^Returned loans \(\d+\)$/ });
    const activeGroup = myLoans(page).getByRole("group", { name: /^Active loans \(\d+\)$/ });
    const record = returnedGroup.getByRole("article").filter({ hasText: ASSET.assetId });
    await expect(record).toContainText(`${ASSET.name} · Returned`);
    await expect(record).toContainText(/Returned \d/);
    await expect(activeGroup.getByRole("article").filter({ hasText: ASSET.assetId })).toHaveCount(0);
    await expect(record).not.toContainText("e2e.custodian");
    const own = (await api(page, "GET", `/loans/${loanId}`)).body;
    expect(own.status).toBe("RETURNED");
    expect(own.returnedAt).toEqual(expect.any(String));
    // FEAT-05 §4 key set + `overdue` (FR-13, #124); a returned loan is never currently overdue (BR-12).
    expect(Object.keys(own).sort()).toEqual(["asset", "assetId", "borrowerId", "checkedOutAt", "checkoutCustodianId", "dueAt",
      "id", "overdue", "requestId", "returnCustodianId", "returnedAt", "status"]);
    expect(own.overdue).toBe(false);
    await evidence(page, testInfo, "borrower-returned-loans");
  });

  test("6. Borrower B sees neither the loan nor its ID; direct access is 404; a repeated return is 409", async ({ page, browser }) => {
    await login(page, "borrowerB");
    await expect(myLoans(page)).not.toContainText(ASSET.assetId);
    await expect(myLoans(page)).not.toContainText(loanId);
    expect((await api(page, "GET", `/loans/${loanId}`)).status).toBe(404);
    expect((await api(page, "POST", `/loans/${loanId}/return`, {})).status).toBe(403);

    const context = await browser.newContext();
    const custodian = await context.newPage();
    await login(custodian, "custodianA");
    const repeat = await api(custodian, "POST", `/loans/${loanId}/return`, {});
    expect(repeat.status).toBe(409);
    expect(repeat.body.error.code).toBe("LOAN_ALREADY_RETURNED");
    await context.close();
  });
});
