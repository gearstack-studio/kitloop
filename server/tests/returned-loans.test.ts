// FEAT-05 returned-loan readback (FR-11, BR-03, BR-04, NFR-01). STS TS-05R-01, 02, 04, 05, 06 in
// docs/sprints/sprint-2/FEAT-05-returned-loans.md. Returned loans are direct fixtures (returnedAt and returnCustodianId set
// together, returnedAt >= checkedOutAt), so these tests do not depend on the FEAT-04 return endpoint (contract §7).
import request from "supertest";
import { RequestStatus, Role } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/db.js";
import { hashPassword } from "../src/password.js";

const origin = "http://localhost:5173";
const password = "synthetic-feat05-password";
const assetIds: string[] = [];
const userIds: string[] = [];
type Session = { id: string; username: string; cookie: string };
let borrowerA: Session, borrowerB: Session, custodian: Session, otherCustodian: Session;

/** Contract §4: the exact borrower loan key set, for list items and detail, active and returned. */
const BORROWER_KEYS = ["asset", "assetId", "borrowerId", "checkedOutAt", "checkoutCustodianId", "dueAt", "id", "overdue", "requestId",
  "returnCustodianId", "returnedAt", "status"];
const HOUR = 3_600_000;

async function session(role: Role): Promise<Session> {
  const user = await prisma.user.create({ data: { username: `f05-${randomUUID()}`, role, passwordHash: await hashPassword(password) } });
  userIds.push(user.id);
  const login = await request(app).post("/api/auth/login").set("Origin", origin).send({ username: user.username, password });
  expect(login.status).toBe(200);
  return { id: user.id, username: user.username, cookie: login.headers["set-cookie"][0].split(";")[0] };
}

/** A fulfilled request and its loan. `returned` = { at, by } makes it a returned loan fixture. */
async function loanFixture(borrower: Session, opts: { checkedOutAt: Date; dueAt: Date; returned?: { at: Date; by: string } }) {
  const assetId = `F05-${randomUUID()}`;
  assetIds.push(assetId);
  await prisma.asset.create({ data: { assetId, name: `Returned-view lens ${assetIds.length}`, category: "Lens", description: "Synthetic",
    custodianAssets: { create: [{ custodianId: custodian.id }, { custodianId: otherCustodian.id }] } } });
  const req = await prisma.borrowRequest.create({ data: { borrowerId: borrower.id, assetId, status: RequestStatus.CHECKED_OUT,
    submittedAt: new Date(opts.checkedOutAt.getTime() - HOUR) } });
  return prisma.loan.create({ data: { requestId: req.id, assetId, borrowerId: borrower.id, checkoutCustodianId: custodian.id,
    checkedOutAt: opts.checkedOutAt, dueAt: opts.dueAt,
    returnedAt: opts.returned?.at ?? null, returnCustodianId: opts.returned?.by ?? null } });
}

const getAs = (who: Session | null, path: string) => {
  const call = request(app).get(`/api${path}`);
  return who ? call.set("Cookie", who.cookie) : call;
};

beforeAll(async () => {
  borrowerA = await session(Role.BORROWER);
  borrowerB = await session(Role.BORROWER);
  custodian = await session(Role.CUSTODIAN);
  otherCustodian = await session(Role.CUSTODIAN);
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

describe("FEAT-05 returned-loan readback (PostgreSQL)", () => {
  const t0 = new Date("2026-11-20T09:00:00.000Z");

  it("TS-05R-01 AC-05R-1/2 [PRES]: /loans/mine lists own active and returned loans with values equal to the rows", async () => {
    const active = await loanFixture(borrowerA, { checkedOutAt: new Date(t0.getTime() + 2 * HOUR), dueAt: new Date(t0.getTime() + 50 * HOUR) });
    const returned1 = await loanFixture(borrowerA, { checkedOutAt: t0, dueAt: new Date(t0.getTime() + 48 * HOUR),
      returned: { at: new Date(t0.getTime() + 24 * HOUR), by: custodian.id } });
    const returned2 = await loanFixture(borrowerA, { checkedOutAt: new Date(t0.getTime() + HOUR), dueAt: new Date(t0.getTime() + 49 * HOUR),
      returned: { at: new Date(t0.getTime() + 30 * HOUR), by: otherCustodian.id } });

    const mine = await getAs(borrowerA, "/loans/mine");
    expect(mine.status).toBe(200);
    const byId = new Map(mine.body.map((loan: { id: string }) => [loan.id, loan]));
    for (const row of [active, returned1, returned2]) {
      const item = byId.get(row.id) as Record<string, unknown>;
      expect(item).toBeDefined();
      expect(item.checkedOutAt).toBe(row.checkedOutAt.toISOString());
      expect(item.dueAt).toBe(row.dueAt.toISOString());
      expect(item.returnedAt).toBe(row.returnedAt?.toISOString() ?? null);
      expect(item.returnCustodianId).toBe(row.returnCustodianId);
      expect(item.status).toBe(row.returnedAt ? "RETURNED" : "ACTIVE");
      expect(item.asset).toEqual({ assetId: row.assetId, name: expect.any(String) });
    }
    // Existing ordering is unchanged: checkedOutAt descending.
    const order = mine.body.map((loan: { id: string }) => loan.id).filter((id: string) => byId.has(id));
    expect(order.slice(0, 3)).toEqual([active.id, returned2.id, returned1.id]);
  });

  it("TS-05R-02 AC-05R-3 [PRES]: borrower list items and detail have exactly the §4 key set and no person name", async () => {
    const returned = await loanFixture(borrowerA, { checkedOutAt: t0, dueAt: new Date(t0.getTime() + 48 * HOUR),
      returned: { at: new Date(t0.getTime() + 5 * HOUR), by: otherCustodian.id } });
    const mine = await getAs(borrowerA, "/loans/mine");
    for (const item of mine.body) expect(Object.keys(item).sort()).toEqual(BORROWER_KEYS);
    const detail = await getAs(borrowerA, `/loans/${returned.id}`);
    expect(detail.status).toBe(200);
    expect(Object.keys(detail.body).sort()).toEqual(BORROWER_KEYS);
    expect(Object.keys(detail.body.asset).sort()).toEqual(["assetId", "name"]);
    for (const body of [JSON.stringify(mine.body), JSON.stringify(detail.body)]) {
      for (const name of [custodian.username, otherCustodian.username, borrowerA.username]) expect(body).not.toContain(name);
      expect(body).not.toMatch(/"(borrower|checkoutCustodian|returnCustodian|username)"/);
    }
  });

  it("TS-05R-04 AC-05R-4 [PRES]: another borrower's active and returned loans are absent and 404 by direct ID", async () => {
    const foreignActive = await loanFixture(borrowerB, { checkedOutAt: t0, dueAt: new Date(t0.getTime() + 48 * HOUR) });
    const foreignReturned = await loanFixture(borrowerB, { checkedOutAt: t0, dueAt: new Date(t0.getTime() + 48 * HOUR),
      returned: { at: new Date(t0.getTime() + HOUR), by: custodian.id } });
    const mine = await getAs(borrowerA, "/loans/mine");
    const ids = mine.body.map((loan: { id: string }) => loan.id);
    expect(ids).not.toContain(foreignActive.id);
    expect(ids).not.toContain(foreignReturned.id);
    for (const id of [foreignReturned.id, foreignActive.id, randomUUID(), "not-a-uuid"]) {
      const r = await getAs(borrowerA, `/loans/${id}`);
      expect(r.status, id).toBe(404);
      expect(r.body.error.code).toBe("NOT_FOUND");
    }
    // The owner still reads their own returned loan.
    expect((await getAs(borrowerB, `/loans/${foreignReturned.id}`)).body.status).toBe("RETURNED");
  });

  it("TS-05R-05 AC-05R-5 [PRES]: anonymous gets 401 on list and detail, a custodian 403 on /loans/mine; rows unchanged", async () => {
    const returned = await loanFixture(borrowerA, { checkedOutAt: t0, dueAt: new Date(t0.getTime() + 48 * HOUR),
      returned: { at: new Date(t0.getTime() + HOUR), by: custodian.id } });
    const before = await prisma.loan.findUniqueOrThrow({ where: { id: returned.id } });
    expect((await getAs(null, "/loans/mine")).status).toBe(401);
    expect((await getAs(null, `/loans/${returned.id}`)).status).toBe(401);
    const asCustodian = await getAs(custodian, "/loans/mine");
    expect(asCustodian.status).toBe(403);
    expect(asCustodian.body.error.code).toBe("FORBIDDEN");
    expect(await prisma.loan.findUniqueOrThrow({ where: { id: returned.id } })).toEqual(before);
  });

  // FR-13 (#124): before FR-13 "not marked overdue" was checked as "no overdue field". FR-13 adds the field, so AC-05R-7
  // is now checked as `overdue: false` (sprint-3-contracts §1 AC-13-2), which is the stronger, explicit form.
  it("TS-05R-06 AC-05R-7 [PRES]: returns before, at and after dueAt read back RETURNED with the exact returnedAt and overdue false", async () => {
    const dueAt = new Date(t0.getTime() + 48 * HOUR);
    const cases = [new Date(dueAt.getTime() - HOUR), dueAt, new Date(dueAt.getTime() + HOUR)];
    const rows = [];
    for (const at of cases) rows.push(await loanFixture(borrowerA, { checkedOutAt: t0, dueAt, returned: { at, by: custodian.id } }));
    const mine = await getAs(borrowerA, "/loans/mine");
    for (const [i, row] of rows.entries()) {
      const item = mine.body.find((loan: { id: string }) => loan.id === row.id);
      expect(item.status).toBe("RETURNED");
      expect(item.returnedAt).toBe(cases[i].toISOString());
      expect(item.overdue).toBe(false);
    }
  });
});
