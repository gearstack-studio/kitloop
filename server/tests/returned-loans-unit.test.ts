// FEAT-05 STS TS-05R-03 (AC-05R-3) [RED]: the borrower response is built from an explicit allowlist (contract §4), so a
// future Loan column or a joined relation can never reach borrowers through the column spread.
import { describe, expect, it } from "vitest";
import { borrowerLoanDto } from "../src/checkout.js";

const KEYS = ["asset", "assetId", "borrowerId", "checkedOutAt", "checkoutCustodianId", "dueAt", "id", "overdue", "requestId",
  "returnCustodianId", "returnedAt", "status"];
const base = {
  id: "11111111-1111-4111-8111-111111111111", requestId: "22222222-2222-4222-8222-222222222222", assetId: "CAM-01",
  borrowerId: "33333333-3333-4333-8333-333333333333", checkoutCustodianId: "44444444-4444-4444-8444-444444444444",
  checkedOutAt: new Date("2026-11-20T09:00:00Z"), dueAt: new Date("2026-11-22T09:00:00Z"),
  returnedAt: null as Date | null, returnCustodianId: null as string | null,
  asset: { assetId: "CAM-01", name: "Mirrorless camera" },
};

describe("borrowerLoanDto (FEAT-05 §4 allowlist)", () => {
  it("TS-05R-03: an active row maps to exactly the §4 keys with status ACTIVE", () => {
    const dto = borrowerLoanDto(base);
    expect(Object.keys(dto).sort()).toEqual(KEYS);
    expect(dto).toMatchObject({ status: "ACTIVE", returnedAt: null, returnCustodianId: null, asset: { assetId: "CAM-01", name: "Mirrorless camera" } });
  });

  it("TS-05R-03: a returned row maps to exactly the §4 keys with status RETURNED", () => {
    const returnedAt = new Date("2026-11-21T09:00:00Z");
    const dto = borrowerLoanDto({ ...base, returnedAt, returnCustodianId: "55555555-5555-4555-8555-555555555555" });
    expect(Object.keys(dto).sort()).toEqual(KEYS);
    expect(dto).toMatchObject({ status: "RETURNED", returnedAt, returnCustodianId: "55555555-5555-4555-8555-555555555555" });
  });

  it("TS-05R-03: extra columns, person relations and extra asset fields are dropped", () => {
    const row = {
      ...base, internalNote: "never for borrowers",
      returnCustodian: { id: "55555555-5555-4555-8555-555555555555", username: "carol.custodian" },
      checkoutCustodian: { id: base.checkoutCustodianId, username: "dave.custodian" },
      borrower: { id: base.borrowerId, username: "alice.borrower" },
      asset: { ...base.asset, description: "internal", retiredAt: null },
    };
    const dto = borrowerLoanDto(row);
    expect(Object.keys(dto).sort()).toEqual(KEYS);
    expect(Object.keys(dto.asset).sort()).toEqual(["assetId", "name"]);
    expect(JSON.stringify(dto)).not.toMatch(/username|internal|never for borrowers/);
  });
});
