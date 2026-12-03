// FEAT-04 return (FR-12, BR-05, BR-07, BR-08, NFR-06). STS TS-04R-01..10, 16, 17, 19 in docs/sprints/sprint-2/FEAT-04-return.md.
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
    // r2 (SDS 5.5, L97): the response carries the asset state recomputed inside the return transaction.
    expect(response.body.assetState).toBe("AVAILABLE");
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
    const response = await returnLoan(custodian, loanId);
    expect(response.status).toBe(200);
    expect(response.body.assetState).toBe("RETIRED");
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

  it("TS-04R-05 AC-04R-4: two different assigned custodians return at once: one success, one 409, the winner's values persist", async () => {
    const { loanId } = await activeLoan();
    const results = await Promise.all([returnLoan(custodian, loanId), returnLoan(otherCustodian, loanId)]);
    expect(results.map(r => r.status).sort()).toEqual([200, 409]);
    const winner = results.find(r => r.status === 200)!;
    const loser = results.find(r => r.status === 409)!;
    expect(loser.body.error.code).toBe("LOAN_ALREADY_RETURNED");
    expect([custodian.id, otherCustodian.id]).toContain(winner.body.returnCustodianId);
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

  it("TS-04R-08 AC-04R-7: Origin, CSRF, JSON, body-key and size rejections use their codes and change nothing", async () => {
    const { loanId, assetId } = await activeLoan();
    const raw = (text: string, headers: Record<string, string> = {}) => {
      let call = request(app).post(`/api/loans/${loanId}/return`).set("Cookie", custodian.cookie)
        .set("Content-Type", "application/json");
      for (const [name, value] of Object.entries({ Origin: origin, "X-CSRF-Token": custodian.csrf, ...headers })) {
        call = call.set(name, value);
      }
      return call.send(text);
    };
    const expectError = async (call: Promise<request.Response>, status: number, code: string) => {
      const response = await call;
      expect(response.status).toBe(status);
      expect(response.body.error.code).toBe(code);
    };
    await expectError(raw("{}", { Origin: "https://evil.example" }), 403, "FORBIDDEN_ORIGIN");
    await expectError(returnLoan(custodian, loanId, {}, false), 403, "INVALID_CSRF");
    await expectError(raw("{}", { "X-CSRF-Token": "wrong-token" }), 403, "INVALID_CSRF");
    await expectError(raw("{not json"), 400, "INVALID_JSON");
    await expectError(raw("null"), 400, "INVALID_JSON");
    await expectError(raw("[]"), 400, "VALIDATION_ERROR");
    await expectError(returnLoan(custodian, loanId, { returnedAt: "2020-01-01T00:00:00.000Z" }), 400, "VALIDATION_ERROR");
    await expectError(returnLoan(custodian, loanId, { pad: "x".repeat(17_000) }), 413, "PAYLOAD_TOO_LARGE");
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

  it("TS-04R-16 AC-04R-11: custodian views carry returnCustodian: null while active and the actor once returned", async () => {
    const { loanId } = await activeLoan();
    const active = await request(app).get("/api/loans/active").set("Cookie", custodian.cookie);
    const item = active.body.find((loan: { id: string }) => loan.id === loanId);
    expect(item).toBeDefined();
    expect(item).toHaveProperty("returnCustodian", null);
    expect((await returnLoan(otherCustodian, loanId)).status).toBe(200);
    const detail = await request(app).get(`/api/loans/${loanId}`).set("Cookie", custodian.cookie);
    expect(detail.status).toBe(200);
    expect(detail.body.returnCustodian).toEqual({ id: otherCustodian.id, username: otherCustodian.username });
  });

  it("TS-04R-17 AC-04R-12: after a return the borrower DTO keeps exactly the FEAT-05 section 4 key set", async () => {
    const { loanId } = await activeLoan();
    expect((await returnLoan(custodian, loanId)).status).toBe(200);
    const keys = ["asset", "assetId", "borrowerId", "checkedOutAt", "checkoutCustodianId", "dueAt", "id", "overdue", "requestId",
      "returnCustodianId", "returnedAt", "status"];
    const mine = await request(app).get("/api/loans/mine").set("Cookie", borrower.cookie);
    const listed = mine.body.find((loan: { id: string }) => loan.id === loanId);
    const direct = await request(app).get(`/api/loans/${loanId}`).set("Cookie", borrower.cookie);
    for (const body of [listed, direct.body]) {
      expect(Object.keys(body).sort()).toEqual(keys);
      expect(Object.keys(body.asset).sort()).toEqual(["assetId", "name"]);
      expect(JSON.stringify(body)).not.toContain(custodian.username);
      expect(JSON.stringify(body)).not.toContain(borrower.username);
    }
  });

  it("TS-04R-19 AC-04R-6: the return waits on the asset lock and re-checks authority under it (assignment removed: 404)", async () => {
    const { loanId, assetId } = await activeLoan();
    let pending: Promise<request.Response> | undefined;
    await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT "assetId" FROM "Asset" WHERE "assetId" = ${assetId} FOR UPDATE`;
      pending = Promise.resolve(returnLoan(custodian, loanId));
      // The return must be blocked on a row lock (the asset row this transaction holds), not finished or failed.
      const deadline = Date.now() + 3000;
      for (;;) {
        const [{ waiting }] = await prisma.$queryRaw<{ waiting: number }[]>`
          SELECT count(*)::int AS waiting FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock' AND query ILIKE '%FOR UPDATE%'`;
        if (waiting > 0) break;
        if (Date.now() > deadline) throw new Error("the return never waited on the asset row lock");
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      await prisma.custodianAsset.deleteMany({ where: { custodianId: custodian.id, assetId } });
    }, { timeout: 15_000 });
    const response = await pending!;
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
    await assertStillActive(loanId, assetId);
  }, 20_000);
});
