// FEAT-05 overdue (FR-13, BR-12, NFR-01). STS TS-13-02 and TS-13-03 in docs/sprints/sprint-3/sprint-3-contracts.md §1.
// Loans are direct fixtures with dueAt far in the past or future, so the real request clock decides `overdue`
// without timing sensitivity. The boundary (at dueAt / ±1 ms) is covered by TS-13-01 with an injected clock.
import request from "supertest";
import { RequestStatus, Role } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/db.js";
import { hashPassword } from "../src/password.js";

const origin = "http://localhost:5173";
const password = "synthetic-feat05-overdue-password";
const DAY = 86_400_000;
const assetIds: string[] = [];
const userIds: string[] = [];
type Session = { id: string; username: string; cookie: string };
let borrowerA: Session, borrowerB: Session, custodian: Session, outsideCustodian: Session;

/** FEAT-05 §4 borrower key set, grown by exactly `overdue` (FR-13 contract §1, FEAT-05 r2). */
const BORROWER_KEYS = ["asset", "assetId", "borrowerId", "checkedOutAt", "checkoutCustodianId", "dueAt", "id", "overdue",
  "requestId", "returnCustodianId", "returnedAt", "status"];

async function session(role: Role): Promise<Session> {
  const user = await prisma.user.create({ data: { username: `f13-${randomUUID()}`, role, passwordHash: await hashPassword(password) } });
  userIds.push(user.id);
  const login = await request(app).post("/api/auth/login").set("Origin", origin).send({ username: user.username, password });
  expect(login.status).toBe(200);
  return { id: user.id, username: user.username, cookie: login.headers["set-cookie"][0].split(";")[0] };
}

/** A fulfilled request and its loan on an asset assigned to `custodian` only. */
async function loanFixture(borrower: Session, opts: { checkedOutAt: Date; dueAt: Date; returnedAt?: Date }) {
  const assetId = `F13-${randomUUID()}`;
  assetIds.push(assetId);
  await prisma.asset.create({ data: { assetId, name: `Overdue-view camera ${assetIds.length}`, category: "Camera", description: "Synthetic",
    custodianAssets: { create: { custodianId: custodian.id } } } });
  const req = await prisma.borrowRequest.create({ data: { borrowerId: borrower.id, assetId, status: RequestStatus.CHECKED_OUT,
    submittedAt: new Date(opts.checkedOutAt.getTime() - DAY) } });
  return prisma.loan.create({ data: { requestId: req.id, assetId, borrowerId: borrower.id, checkoutCustodianId: custodian.id,
    checkedOutAt: opts.checkedOutAt, dueAt: opts.dueAt,
    returnedAt: opts.returnedAt ?? null, returnCustodianId: opts.returnedAt ? custodian.id : null } });
}

const getAs = (who: Session | null, path: string) => {
  const call = request(app).get(`/api${path}`);
  return who ? call.set("Cookie", who.cookie) : call;
};
const findIn = (body: { id: string }[], id: string) => body.find(loan => loan.id === id) as Record<string, unknown> | undefined;

let pastDue: { id: string }, future: { id: string }, returnedLate: { id: string };

beforeAll(async () => {
  borrowerA = await session(Role.BORROWER);
  borrowerB = await session(Role.BORROWER);
  custodian = await session(Role.CUSTODIAN);
  outsideCustodian = await session(Role.CUSTODIAN);
  const now = Date.now();
  pastDue = await loanFixture(borrowerA, { checkedOutAt: new Date(now - 10 * DAY), dueAt: new Date(now - 3 * DAY) });
  future = await loanFixture(borrowerA, { checkedOutAt: new Date(now - DAY), dueAt: new Date(now + 5 * DAY) });
  returnedLate = await loanFixture(borrowerA, { checkedOutAt: new Date(now - 20 * DAY), dueAt: new Date(now - 15 * DAY),
    returnedAt: new Date(now - 12 * DAY) });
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

describe("FEAT-05 overdue status (PostgreSQL, FR-13 / BR-12)", () => {
  it("TS-13-02 AC-13-1/2 [RED]: /loans/mine flags only the past-due active loan, with dueAt unchanged", async () => {
    const mine = await getAs(borrowerA, "/loans/mine");
    expect(mine.status).toBe(200);
    expect(findIn(mine.body, pastDue.id)).toMatchObject({ status: "ACTIVE", overdue: true });
    expect(findIn(mine.body, future.id)).toMatchObject({ status: "ACTIVE", overdue: false });
    expect(findIn(mine.body, returnedLate.id)).toMatchObject({ status: "RETURNED", overdue: false });
    const row = await prisma.loan.findUniqueOrThrow({ where: { id: pastDue.id } });
    expect(findIn(mine.body, pastDue.id)?.dueAt).toBe(row.dueAt.toISOString());
  });

  it("TS-13-02 AC-13-1 [RED]: /loans/active (custodian scope) flags the past-due loan and not the future one", async () => {
    const active = await getAs(custodian, "/loans/active");
    expect(active.status).toBe(200);
    expect(findIn(active.body, pastDue.id)).toMatchObject({ overdue: true });
    expect(findIn(active.body, future.id)).toMatchObject({ overdue: false });
    expect(findIn(active.body, returnedLate.id)).toBeUndefined();
  });

  it("TS-13-02 contract §1 [PRES] (review on #130): /loans/active keeps checkedOutAt-descending order; overdue-first is client-only", async () => {
    const active = await getAs(custodian, "/loans/active");
    const times = (active.body as { checkedOutAt: string }[]).map(loan => Date.parse(loan.checkedOutAt));
    expect(times.length).toBeGreaterThanOrEqual(2);
    expect(times).toEqual([...times].sort((a, b) => b - a));
    // The fixtures differ from the overdue-first order: `future` was checked out later, so the API lists it first.
    const ids = (active.body as { id: string }[]).map(loan => loan.id);
    expect(ids.indexOf(future.id)).toBeLessThan(ids.indexOf(pastDue.id));
  });

  it("TS-13-02 AC-13-1/2 [RED]: /loans/:id gives the same overdue value to the borrower and the custodian", async () => {
    for (const [loan, expected] of [[pastDue, true], [future, false], [returnedLate, false]] as const) {
      for (const who of [borrowerA, custodian]) {
        const detail = await getAs(who, `/loans/${loan.id}`);
        expect(detail.status).toBe(200);
        expect(detail.body.overdue).toBe(expected);
      }
    }
  });

  it("TS-13-03 AC-13-4 [RED]: the borrower key set is FEAT-05 §4 plus exactly `overdue`, with no person name", async () => {
    const mine = await getAs(borrowerA, "/loans/mine");
    for (const item of mine.body) expect(Object.keys(item).sort()).toEqual(BORROWER_KEYS);
    const detail = await getAs(borrowerA, `/loans/${pastDue.id}`);
    expect(Object.keys(detail.body).sort()).toEqual(BORROWER_KEYS);
    const body = JSON.stringify([mine.body, detail.body]);
    for (const name of [custodian.username, borrowerA.username]) expect(body).not.toContain(name);
  });

  it("TS-13-03 AC-13-4 / NFR-01 [PRES]: anonymous, wrong-role and cross-user reads are rejected and expose no overdue flag", async () => {
    expect((await getAs(null, "/loans/mine")).status).toBe(401);
    expect((await getAs(null, "/loans/active")).status).toBe(401);
    expect((await getAs(null, `/loans/${pastDue.id}`)).status).toBe(401);
    expect((await getAs(borrowerA, "/loans/active")).status).toBe(403);
    expect((await getAs(custodian, "/loans/mine")).status).toBe(403);
    const otherBorrower = await getAs(borrowerB, "/loans/mine");
    expect(otherBorrower.status).toBe(200);
    expect(findIn(otherBorrower.body, pastDue.id)).toBeUndefined();
    expect((await getAs(borrowerB, `/loans/${pastDue.id}`)).status).toBe(404);
    expect(findIn((await getAs(outsideCustodian, "/loans/active")).body, pastDue.id)).toBeUndefined();
    expect((await getAs(outsideCustodian, `/loans/${pastDue.id}`)).status).toBe(404);
  });
});
