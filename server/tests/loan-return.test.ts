// FEAT-04 return (FR-12, BR-05, BR-07, BR-08, NFR-06). STS TS-04R-01..10 in docs/sprints/sprint-2/FEAT-04-return.md.
import request from "supertest";
import { Role } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/db.js";
import { hashPassword } from "../src/password.js";

const origin = "http://localhost:5173";
const password = "synthetic-return-password";
const assetIds: string[] = [];
const userIds: string[] = [];
type Session = { id: string; username: string; cookie: string; csrf: string };
let custodian: Session, otherCustodian: Session, foreignCustodian: Session, borrower: Session, otherBorrower: Session;

async function session(role: Role): Promise<Session> {
  const user = await prisma.user.create({ data: { username: `ret-${randomUUID()}`, role, passwordHash: await hashPassword(password) } });
  userIds.push(user.id);
  const result = await request(app).post("/api/auth/login").set("Origin", origin).send({ username: user.username, password });
  expect(result.status).toBe(200);
  return { id: user.id, username: user.username, cookie: result.headers["set-cookie"][0].split(";")[0], csrf: result.headers["x-csrf-token"] };
}

/** Borrower requests, assigned custodian checks out through the real API: returns an ACTIVE loan. */
async function activeLoan() {
  const assetId = `RETURN-${randomUUID()}`;
  assetIds.push(assetId);
  await prisma.asset.create({ data: { assetId, name: "Return camera", category: "Camera", description: "Synthetic",
    custodianAssets: { create: [{ custodianId: custodian.id }, { custodianId: otherCustodian.id }] } } });
  const created = await request(app).post("/api/requests").set("Origin", origin)
    .set("Cookie", borrower.cookie).set("X-CSRF-Token", borrower.csrf).send({ assetId });
  expect(created.status).toBe(201);
  const checkout = await request(app).post(`/api/requests/${created.body.id}/checkout`).set("Origin", origin)
    .set("Cookie", custodian.cookie).set("X-CSRF-Token", custodian.csrf)
    .send({ assetId, dueAt: new Date(Date.now() + 3 * 86_400_000).toISOString() });
  expect(checkout.status).toBe(201);
  return { assetId, requestId: created.body.id as string, loanId: checkout.body.id as string };
}

function returnLoan(who: Session | null, loanId: string, body?: unknown, csrf = true) {
  let call = request(app).post(`/api/loans/${loanId}/return`).set("Origin", origin);
  if (who) call = call.set("Cookie", who.cookie);
  if (who && csrf) call = call.set("X-CSRF-Token", who.csrf);
  return body === undefined ? call.send() : call.send(body as object);
}

async function loanRow(loanId: string) {
  return prisma.loan.findUniqueOrThrow({ where: { id: loanId } });
}
async function catalogEntry(assetId: string) {
  const catalog = await request(app).get("/api/assets").set("Cookie", otherBorrower.cookie);
  expect(catalog.status).toBe(200);
  return catalog.body.find((asset: { assetId: string }) => asset.assetId === assetId);
}
async function assertStillActive(loanId: string, assetId: string) {
  const row = await loanRow(loanId);
  expect(row.returnedAt).toBeNull();
  expect(row.returnCustodianId).toBeNull();
  expect((await catalogEntry(assetId))?.available).toBe(false);
}

beforeAll(async () => {
  custodian = await session(Role.CUSTODIAN);
  otherCustodian = await session(Role.CUSTODIAN);
  foreignCustodian = await session(Role.CUSTODIAN);
  borrower = await session(Role.BORROWER);
  otherBorrower = await session(Role.BORROWER);
});
afterAll(async () => {
  await prisma.loan.deleteMany({ where: { assetId: { in: assetIds } } });
  await prisma.borrowRequest.deleteMany({ where: { assetId: { in: assetIds } } });
  await prisma.custodianAsset.deleteMany({ where: { assetId: { in: assetIds } } });
  await prisma.asset.deleteMany({ where: { assetId: { in: assetIds } } });
  await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.$disconnect();
});

describe("FEAT-04 return: POST /api/loans/:id/return (PostgreSQL)", () => {
  it("TS-04R-01 AC-04R-1: the assigned custodian returns an active loan; one server return time and the actor persist", async () => {
    const { loanId } = await activeLoan();
    const before = Date.now();
    const response = await returnLoan(custodian, loanId);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: loanId, status: "RETURNED", returnCustodianId: custodian.id,
      returnCustodian: { id: custodian.id, username: custodian.username } });
    const row = await loanRow(loanId);
    expect(row.returnedAt).not.toBeNull();
    expect(row.returnedAt!.getTime()).toBeGreaterThanOrEqual(row.checkedOutAt.getTime());
    expect(row.returnedAt!.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(row.returnCustodianId).toBe(custodian.id);
    expect(new Date(response.body.returnedAt).getTime()).toBe(row.returnedAt!.getTime());
  });

  it("TS-04R-01 AC-04R-1: another custodian assigned to the asset may return a loan checked out by a colleague", async () => {
    const { loanId } = await activeLoan();
    const response = await returnLoan(otherCustodian, loanId);
    expect(response.status).toBe(200);
    expect((await loanRow(loanId)).returnCustodianId).toBe(otherCustodian.id);
  });

  it("TS-04R-02 AC-04R-2: the returned asset is available again and a new request for it is accepted", async () => {
    const { loanId, assetId } = await activeLoan();
    expect((await catalogEntry(assetId))?.available).toBe(false);
    expect((await returnLoan(custodian, loanId)).status).toBe(200);

    expect((await catalogEntry(assetId))?.available).toBe(true);
    const again = await request(app).post("/api/requests").set("Origin", origin)
      .set("Cookie", otherBorrower.cookie).set("X-CSRF-Token", otherBorrower.csrf).send({ assetId });
    expect(again.status).toBe(201);
  });

  it("TS-04R-03 AC-04R-2: returning a loan on a retired asset closes the loan but the asset stays unavailable", async () => {
    const { loanId, assetId } = await activeLoan();
    await prisma.asset.update({ where: { assetId }, data: { retiredAt: new Date() } });
    expect((await returnLoan(custodian, loanId)).status).toBe(200);
    expect((await loanRow(loanId)).returnedAt).not.toBeNull();
    const asset = await prisma.asset.findUniqueOrThrow({ where: { assetId } });
    expect(asset.retiredAt).not.toBeNull();
    const entry = await catalogEntry(assetId);
    expect(entry === undefined || entry.available === false).toBe(true);
  });

  it("TS-04R-04 AC-04R-3: a repeated return is 409 LOAN_ALREADY_RETURNED and keeps the first return time and actor", async () => {
    const { loanId } = await activeLoan();
    expect((await returnLoan(custodian, loanId)).status).toBe(200);
    const first = await loanRow(loanId);

    const repeat = await returnLoan(otherCustodian, loanId);
    expect(repeat.status).toBe(409);
    expect(repeat.body.error.code).toBe("LOAN_ALREADY_RETURNED");
    const after = await loanRow(loanId);
    expect(after.returnedAt!.getTime()).toBe(first.returnedAt!.getTime());
    expect(after.returnCustodianId).toBe(custodian.id);
  });

  it("TS-04R-05 AC-04R-4: two simultaneous returns give exactly one success and one 409 with a single return time", async () => {
    const { loanId } = await activeLoan();
    const results = await Promise.all([returnLoan(custodian, loanId), returnLoan(otherCustodian, loanId)]);
    expect(results.map(r => r.status).sort()).toEqual([200, 409]);
    const winner = results.find(r => r.status === 200)!;
    const row = await loanRow(loanId);
    expect(row.returnCustodianId).toBe(winner.body.returnCustodianId);
    expect(new Date(winner.body.returnedAt).getTime()).toBe(row.returnedAt!.getTime());
  });

  it("TS-04R-06 AC-04R-5: a borrower gets 403 and an anonymous caller 401; the loan stays active", async () => {
    const { loanId, assetId } = await activeLoan();
    const asBorrower = await returnLoan(borrower, loanId);
    expect(asBorrower.status).toBe(403);
    const anonymous = await returnLoan(null, loanId);
    expect(anonymous.status).toBe(401);
    await assertStillActive(loanId, assetId);
  });

  it("TS-04R-07 AC-04R-6: an unassigned custodian, an unknown ID and a malformed ID all get 404 without disclosure", async () => {
    const { loanId, assetId } = await activeLoan();
    const foreign = await returnLoan(foreignCustodian, loanId);
    expect(foreign.status).toBe(404);
    expect(foreign.body.error.code).toBe("NOT_FOUND");
    expect((await returnLoan(custodian, randomUUID())).status).toBe(404);
    expect((await returnLoan(custodian, "not-a-uuid")).status).toBe(404);
    await assertStillActive(loanId, assetId);
  });

  it("TS-04R-08 AC-04R-7: missing CSRF is 403, a body with keys is 400, an oversized body is 413; nothing changes", async () => {
    const { loanId, assetId } = await activeLoan();
    expect((await returnLoan(custodian, loanId, {}, false)).status).toBe(403);
    const withKeys = await returnLoan(custodian, loanId, { returnedAt: "2020-01-01T00:00:00.000Z" });
    expect(withKeys.status).toBe(400);
    expect(withKeys.body.error.code).toBe("VALIDATION_ERROR");
    expect((await returnLoan(custodian, loanId, { pad: "x".repeat(17_000) })).status).toBe(413);
    await assertStillActive(loanId, assetId);
    expect((await returnLoan(custodian, loanId, {})).status).toBe(200);
  });

  it("TS-04R-09 AC-04R-8: a database failure during return rolls back, keeps the loan active, and a retry succeeds", async () => {
    const { loanId, assetId } = await activeLoan();
    await prisma.$executeRawUnsafe(`CREATE FUNCTION reject_test_return() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW."assetId" = '${assetId}' AND NEW."returnedAt" IS NOT NULL THEN RAISE EXCEPTION 'synthetic return failure'; END IF; RETURN NEW; END $$`);
    await prisma.$executeRawUnsafe('CREATE TRIGGER reject_test_return BEFORE UPDATE ON "Loan" FOR EACH ROW EXECUTE FUNCTION reject_test_return()');
    try {
      const failed = await returnLoan(custodian, loanId);
      expect(failed.status).toBe(500);
      expect(JSON.stringify(failed.body)).not.toMatch(/synthetic return failure|reject_test_return|prisma/i);
      await assertStillActive(loanId, assetId);
    } finally {
      await prisma.$executeRawUnsafe('DROP TRIGGER reject_test_return ON "Loan"');
      await prisma.$executeRawUnsafe("DROP FUNCTION reject_test_return()");
    }
    expect((await returnLoan(custodian, loanId)).status).toBe(200);
    expect((await catalogEntry(assetId))?.available).toBe(true);
  });

  it("TS-04R-10 AC-04R-9: after return the loan leaves the active list, the borrower reads it RETURNED, the request stays CHECKED_OUT", async () => {
    const { loanId, requestId } = await activeLoan();
    expect((await returnLoan(custodian, loanId)).status).toBe(200);

    const active = await request(app).get("/api/loans/active").set("Cookie", custodian.cookie);
    expect(active.status).toBe(200);
    expect(active.body.some((loan: { id: string }) => loan.id === loanId)).toBe(false);

    const mine = await request(app).get("/api/loans/mine").set("Cookie", borrower.cookie);
    const own = mine.body.find((loan: { id: string }) => loan.id === loanId);
    expect(own).toMatchObject({ status: "RETURNED" });
    expect(own.returnedAt).not.toBeNull();
    const direct = await request(app).get(`/api/loans/${loanId}`).set("Cookie", borrower.cookie);
    expect(direct.status).toBe(200);
    expect(direct.body).toMatchObject({ status: "RETURNED" });
    // BR-04 / UAT-E03: borrowers never receive person names.
    expect(direct.body.borrower).toBeUndefined();
    expect(direct.body.checkoutCustodian).toBeUndefined();
    expect(direct.body.returnCustodian).toBeUndefined();

    const custodianRead = await request(app).get(`/api/loans/${loanId}`).set("Cookie", custodian.cookie);
    expect(custodianRead.body.returnCustodian).toEqual({ id: custodian.id, username: custodian.username });

    expect((await prisma.borrowRequest.findUniqueOrThrow({ where: { id: requestId } })).status).toBe("CHECKED_OUT");
  });
});
