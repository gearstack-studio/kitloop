// FEAT-04 return r2 (M-2): one injectable application clock. STS TS-04R-18 in docs/sprints/sprint-2/FEAT-04-return.md.
import { RequestStatus, Role } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/db.js";
import { returnLoan } from "../src/loan-return.js";

const HOUR = 3_600_000;
const assetIds: string[] = [];
const userIds: string[] = [];
let custodianId: string, borrowerId: string;

/** Synthetic active loan created directly, with a fixed checkout instant, so the clock can be placed around it. */
async function fixedLoan(checkedOutAt: Date, dueAt: Date) {
  const assetId = `CLOCK-${randomUUID()}`;
  assetIds.push(assetId);
  await prisma.asset.create({ data: { assetId, name: "Clock camera", category: "Camera", description: "Synthetic",
    custodianAssets: { create: { custodianId } } } });
  const request = await prisma.borrowRequest.create({ data: { borrowerId, assetId, status: RequestStatus.CHECKED_OUT } });
  return prisma.loan.create({ data: { requestId: request.id, assetId, borrowerId, checkoutCustodianId: custodianId, checkedOutAt, dueAt } });
}

beforeAll(async () => {
  for (const role of [Role.CUSTODIAN, Role.BORROWER]) {
    const user = await prisma.user.create({ data: { username: `clock-${randomUUID()}`, role, passwordHash: "synthetic-not-a-login" } });
    userIds.push(user.id);
    if (role === Role.CUSTODIAN) custodianId = user.id; else borrowerId = user.id;
  }
});
afterAll(async () => {
  await prisma.loan.deleteMany({ where: { assetId: { in: assetIds } } });
  await prisma.borrowRequest.deleteMany({ where: { assetId: { in: assetIds } } });
  await prisma.custodianAsset.deleteMany({ where: { assetId: { in: assetIds } } });
  await prisma.asset.deleteMany({ where: { assetId: { in: assetIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});

describe("FEAT-04 return clock (PostgreSQL, injected application clock)", () => {
  const checkedOutAt = new Date("2026-11-20T03:00:00.000Z");
  const dueAt = new Date(checkedOutAt.getTime() + 48 * HOUR);

  for (const [label, at] of [["before", new Date(dueAt.getTime() - HOUR)], ["exactly at", dueAt], ["after", new Date(dueAt.getTime() + HOUR)]] as const) {
    it(`TS-04R-18 AC-04R-13: a return ${label} dueAt stores exactly the injected instant`, async () => {
      const loan = await fixedLoan(checkedOutAt, dueAt);
      const result = await returnLoan(custodianId, loan.id, () => at);
      expect(result.status).toBe("RETURNED");
      expect(result.returnedAt?.getTime()).toBe(at.getTime());
      const row = await prisma.loan.findUniqueOrThrow({ where: { id: loan.id } });
      expect(row.returnedAt?.getTime()).toBe(at.getTime());
      expect(row.returnCustodianId).toBe(custodianId);
    });
  }

  it("TS-04R-18 AC-04R-13: a clock earlier than checkedOutAt is rejected by the CHECK and the loan stays active", async () => {
    const loan = await fixedLoan(checkedOutAt, dueAt);
    await expect(returnLoan(custodianId, loan.id, () => new Date(checkedOutAt.getTime() - 1000))).rejects.toThrow();
    const row = await prisma.loan.findUniqueOrThrow({ where: { id: loan.id } });
    expect(row.returnedAt).toBeNull();
    expect(row.returnCustodianId).toBeNull();
  });
});
