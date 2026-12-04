import { createRequire } from "node:module";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { DB_NAME, SERVER_DIR, e2eDatabaseUrl } from "../support/env";
import { api, card, catalog, evidence, login, myRequests } from "../support/helpers";

// FEAT-02 search and filter (FR-16): STS TS-16-05 in docs/sprints/sprint-3/sprint-3-contracts.md §3.
// Borrower A searches, filters, reloads and requests from a filtered result. Dedicated fixtures (one available, one
// checked out, one retired lantern and an unrelated map case) are inserted directly into the isolated e2e database.
test.describe.configure({ mode: "serial" });

const ids = { lantern: "KL-S16-LAN-1", spare: "KL-S16-LAN-2", old: "KL-S16-LAN-3", map: "KL-S16-MAP-1" } as const;
const search = (page: Page) => catalog(page).getByRole("searchbox", { name: "Search equipment" });
const category = (page: Page) => catalog(page).getByRole("combobox", { name: "Category" });
const availability = (page: Page) => catalog(page).getByRole("combobox", { name: "Availability" });
const shownIds = (page: Page) => catalog(page).getByRole("article").locator("code");

test.beforeAll(async () => {
  const { PrismaClient } = createRequire(path.join(SERVER_DIR, "package.json"))("@prisma/client");
  const prisma = new PrismaClient({ datasourceUrl: e2eDatabaseUrl() });
  try {
    const [{ db }] = (await prisma.$queryRawUnsafe("select current_database() as db")) as Array<{ db: string }>;
    if (db !== DB_NAME || !/^kitloop_e2e_/.test(db)) throw new Error(`Refusing to add search fixtures to "${db}"`);
    if (await prisma.asset.findUnique({ where: { assetId: ids.lantern } })) return;
    const custodian = await prisma.user.findUniqueOrThrow({ where: { username: "e2e.custodian.a" } });
    const borrowerB = await prisma.user.findUniqueOrThrow({ where: { username: "e2e.borrower.b" } });
    const asset = (assetId: string, name: string, cat: string, extra: object = {}) => prisma.asset.create({ data: {
      assetId, name, category: cat, description: `Synthetic e2e fixture: spec 14 ${assetId}`, ...extra,
      custodianAssets: { create: { custodianId: custodian.id } } } });
    await asset(ids.lantern, "Survey lantern", "Lighting S16");
    await asset(ids.spare, "Survey lantern spare", "Lighting S16");
    await asset(ids.old, "Survey lantern old", "Lighting S16", { retiredAt: new Date() });
    await asset(ids.map, "Survey map case", "Field S16");
    const held = await prisma.borrowRequest.create({ data: { borrowerId: borrowerB.id, assetId: ids.spare, status: "CHECKED_OUT" } });
    await prisma.loan.create({ data: { requestId: held.id, assetId: ids.spare, borrowerId: borrowerB.id, checkoutCustodianId: custodian.id,
      checkedOutAt: new Date(Date.now() - 3_600_000), dueAt: new Date(Date.now() + 5 * 86_400_000) } });
  } finally {
    await prisma.$disconnect();
  }
});

test.describe("Sprint 3 catalog search and filter journey (TS-16-05)", () => {
  test("1. Borrower A searches by name: matching non-retired lanterns only, and the URL keeps the search", async ({ page }, testInfo) => {
    await login(page, "borrowerA");
    await search(page).fill("survey LANTERN");
    await expect(shownIds(page)).toHaveText([ids.lantern, ids.spare]);
    await expect(page).toHaveURL(/\/dashboard\?q=survey\+LANTERN$/);
    await expect(card(page, ids.spare)).toContainText("Checked out");
    await evidence(page, testInfo, "catalog-search-by-name");
  });

  test("2. Category and availability narrow the result (AND); a reload keeps every criterion", async ({ page }, testInfo) => {
    await login(page, "borrowerA");
    await search(page).fill("s16-lan");
    await expect(shownIds(page)).toHaveText([ids.lantern, ids.spare]);
    await category(page).selectOption("Lighting S16");
    await availability(page).selectOption("true");
    await expect(shownIds(page)).toHaveText([ids.lantern]);
    await page.reload();
    await expect(shownIds(page)).toHaveText([ids.lantern]);
    await expect(search(page)).toHaveValue("s16-lan");
    await expect(category(page)).toHaveValue("Lighting S16");
    await expect(availability(page)).toHaveValue("true");
    await evidence(page, testInfo, "catalog-filtered-after-reload");
  });

  test("3. Borrower A requests the asset from the filtered result; the request is PENDING", async ({ page }) => {
    await login(page, "borrowerA");
    await category(page).selectOption("Lighting S16");
    await availability(page).selectOption("true");
    await expect(shownIds(page)).toHaveText([ids.lantern]);
    await card(page, ids.lantern).getByRole("button", { name: new RegExp(`Request to borrow .*${ids.lantern}`) }).click();
    await expect(page).toHaveURL(/\/requests$/);
    await expect(page.getByLabel("Available equipment")).toHaveValue(ids.lantern);
    await page.getByRole("button", { name: "Submit request" }).click();
    await expect(page.getByText("Borrow request submitted with PENDING status.")).toBeVisible();
    await expect(myRequests(page).getByRole("article").filter({ hasText: ids.lantern })).toContainText("PENDING");
  });

  test("4. No match shows the empty message; Clear filters restores the full catalog", async ({ page }, testInfo) => {
    await login(page, "borrowerA");
    await search(page).fill("no-such-equipment-s16");
    await expect(catalog(page).getByText("No equipment matches these filters.")).toBeVisible();
    await expect(shownIds(page)).toHaveCount(0);
    await evidence(page, testInfo, "catalog-search-empty");
    await catalog(page).getByRole("button", { name: "Clear filters" }).click();
    await expect(card(page, ids.map)).toBeVisible();
    await expect(card(page, ids.old)).toHaveCount(0);
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("5. The API refuses invalid criteria with 400 fields and never lists the retired asset", async ({ page }) => {
    await login(page, "borrowerA");
    const invalid = await api(page, "GET", "/assets?available=yes&foo=1");
    expect(invalid.status).toBe(400);
    expect(Object.keys((invalid.body as { error: { fields: object } }).error.fields).sort()).toEqual(["available", "foo"]);
    const retired = await api(page, "GET", `/assets?q=${ids.old}`);
    expect(retired.status).toBe(200);
    expect(retired.body).toEqual([]);
  });
});
