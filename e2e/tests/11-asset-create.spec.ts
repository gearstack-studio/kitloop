import { expect, test } from "@playwright/test";
import { api, card, evidence, futureLocal, login, myRequests, pendingQueue, signOut } from "../support/helpers";

// FEAT-07 asset creation (FR-14), STS TS-14-15 in docs/sprints/sprint-3/FEAT-07-asset-create.md:
//   Custodian A adds an asset in the UI -> it is in the catalog as available -> Borrower B requests it ->
//   only Custodian A (the creator, BR-05) sees and checks it out -> the asset is unavailable.
// Serial: later tests use the asset created by the first. The Asset ID is unique to this spec's fresh database.
test.describe.configure({ mode: "serial" });
const assetId = "KL-E2E-NEW-001";

test.describe("FEAT-07 add equipment -> catalog -> request -> checkout", () => {
  test("Custodian A adds an asset; invalid and duplicate input is refused with field messages", async ({ page }, testInfo) => {
    await login(page, "custodianA");
    const form = page.getByRole("form", { name: "Add equipment" });
    await form.getByLabel("Asset ID").fill("kl e2e");
    await form.getByLabel("Name").fill("Field recorder");
    await form.getByLabel("Category").fill("Audio");
    await form.getByLabel("Description").fill("Synthetic e2e asset created through the UI");
    await form.getByRole("button", { name: "Add equipment" }).click();
    await expect(form.getByText(/Use 3–40 capital letters/)).toBeVisible();
    await expect(form.getByLabel("Asset ID")).toHaveAttribute("aria-invalid", "true");
    await expect(form.getByLabel("Name")).toHaveValue("Field recorder");

    await form.getByLabel("Asset ID").fill(assetId);
    await form.getByRole("button", { name: "Add equipment" }).click();
    await expect(page.getByRole("status").filter({ hasText: `Added ${assetId} Field recorder` })).toBeVisible();
    await expect(form.getByLabel("Asset ID")).toHaveValue("");
    await expect(card(page, assetId).getByText("Available", { exact: true })).toBeVisible();
    await evidence(page, testInfo, "asset-created");

    // A duplicate Asset ID is refused under the field, and nothing changes.
    await form.getByLabel("Asset ID").fill(assetId);
    await form.getByLabel("Name").fill("Duplicate recorder");
    await form.getByLabel("Category").fill("Audio");
    await form.getByLabel("Description").fill("Must be refused");
    await form.getByRole("button", { name: "Add equipment" }).click();
    await expect(form.getByText("This Asset ID already exists")).toBeVisible();
    await expect(card(page, assetId).getByRole("heading")).toHaveText("Field recorder");

    // Persisted: still listed after a reload.
    await page.reload();
    await expect(card(page, assetId).getByText("Available", { exact: true })).toBeVisible();
  });

  test("Borrowers see no form and cannot create through the API (403)", async ({ page }) => {
    await login(page, "borrowerB");
    await expect(page.getByRole("form", { name: "Add equipment" })).toHaveCount(0);
    const attempt = await api(page, "POST", "/assets", { assetId: "KL-E2E-NEW-002", name: "x", category: "x", description: "x" });
    expect(attempt.status).toBe(403);

    // Borrower B requests the new asset from the catalog.
    await card(page, assetId).getByRole("button", { name: new RegExp(`Request to borrow .*${assetId}`) }).click();
    await expect(page.getByLabel("Available equipment")).toHaveValue(assetId);
    await page.getByRole("button", { name: "Submit request" }).click();
    await expect(page.getByText("Borrow request submitted with PENDING status.")).toBeVisible();
    await expect(myRequests(page).getByRole("article").filter({ hasText: `${assetId} · PENDING` })).toHaveCount(1);
    await signOut(page);

    // BR-05: Custodian B is not assigned to the new asset and does not see the request.
    await login(page, "custodianB");
    await expect(pendingQueue(page).getByText(assetId)).toHaveCount(0);
  });

  test("Custodian A, the creator, checks the new asset out; it is then unavailable", async ({ page }, testInfo) => {
    await login(page, "custodianA");
    const entry = pendingQueue(page).getByRole("article").filter({ hasText: assetId });
    await entry.getByLabel(`Due date for ${assetId}`).fill(futureLocal(3));
    await entry.getByRole("button", { name: "Check out" }).click();
    await expect(page.getByText(/Checkout recorded/)).toBeVisible();
    await expect(card(page, assetId).getByText("Checked out", { exact: true })).toBeVisible();
    await evidence(page, testInfo, "asset-checked-out");
  });
});
