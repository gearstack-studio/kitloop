// FEAT-06 custodian inventory summary (FR-17, BR-05, NFR-01). STS TS-17-01 to TS-17-03 in
// docs/sprints/sprint-3/sprint-3-contracts.md §4: GET /api/inventory/summary returns { total, available, checkedOut, retired }
// for the caller's assigned assets, classified once by assetState, so it agrees with GET /api/inventory/assets.
import request from "supertest";
import { Role } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/db.js";
import { hashPassword } from "../src/password.js";

const origin = "http://localhost:5173";
const password = "synthetic-fr17-password";
const DAY = 86_400_000;
const assetIds: string[] = [];
const userIds: string[] = [];
type Session = { id: string; cookie: string; csrf: string };
type Summary = { total: number; available: number; checkedOut: number; retired: number };
let custodian: Session, foreignCustodian: Session, borrower: Session;

async function session(role: Role): Promise<Session> {
  const user = await prisma.user.create({ data: { username: `f17-${randomUUID()}`, role, passwordHash: await hashPassword(password) } });
  userIds.push(user.id);
  const result = await request(app).post("/api/auth/login").set("Origin", origin).send({ username: user.username, password });
  expect(result.status).toBe(200);
  return { id: user.id, cookie: result.headers["set-cookie"][0].split(";")[0], csrf: result.headers["x-csrf-token"] };
}

async function asset(owner: Session, name: string) {
  const assetId = `F17-${randomUUID().slice(0, 18).toUpperCase()}`;
  assetIds.push(assetId);
  await prisma.asset.create({ data: { assetId, name, category: "Camera", description: "Synthetic FR-17 fixture",
    custodianAssets: { create: { custodianId: owner.id } } } });
  return assetId;
}

const post = (who: Session, path: string, body?: object) =>
  request(app).post(`/api${path}`).set("Origin", origin).set("Cookie", who.cookie).set("X-CSRF-Token", who.csrf).send(body);
const summary = (who: Session) => request(app).get("/api/inventory/summary").set("Cookie", who.cookie);
async function counts(who: Session): Promise<Summary> {
  const response = await summary(who);
  expect(response.status).toBe(200);
  return response.body as Summary;
}
/** The independent classification: the caller's list from GET /api/inventory/assets. */
async function fromList(who: Session): Promise<Summary> {
  const list = await request(app).get("/api/inventory/assets").set("Cookie", who.cookie);
  expect(list.status).toBe(200);
  const states = (list.body as { assetState: string }[]).map(item => item.assetState);
  return { total: states.length, available: states.filter(state => state === "AVAILABLE").length,
    checkedOut: states.filter(state => state === "CHECKED_OUT").length, retired: states.filter(state => state === "RETIRED").length };
}
async function checkOut(assetId: string, by: Session = custodian) {
  const created = await post(borrower, "/requests", { assetId });
  expect(created.status).toBe(201);
  const loan = await post(by, `/requests/${created.body.id}/checkout`, { assetId, dueAt: new Date(Date.now() + 3 * DAY).toISOString() });
  expect(loan.status).toBe(201);
  return loan.body.id as string;
}

beforeAll(async () => {
  custodian = await session(Role.CUSTODIAN);
  foreignCustodian = await session(Role.CUSTODIAN);
  borrower = await session(Role.BORROWER);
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

describe("FR-17 GET /api/inventory/summary (PostgreSQL)", () => {
  it("TS-17-01 AC-17-1/2 [RED]: counts equal the caller's list, foreign assets excluded, total = available + checkedOut + retired", async () => {
    await asset(custodian, "Summary available A");
    await asset(custodian, "Summary available B");
    await checkOut(await asset(custodian, "Summary checked out"));
    const retiredId = await asset(custodian, "Summary retired");
    expect((await post(custodian, `/assets/${retiredId}/retire`)).status).toBe(200);
    await asset(foreignCustodian, "Foreign available");
    await checkOut(await asset(foreignCustodian, "Foreign checked out"), foreignCustodian);

    const response = await summary(custodian);
    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(Object.keys(response.body).sort()).toEqual(["available", "checkedOut", "retired", "total"]);
    expect(response.body).toEqual({ total: 4, available: 2, checkedOut: 1, retired: 1 });
    expect(response.body).toEqual(await fromList(custodian));
    const { total, available, checkedOut, retired } = response.body as Summary;
    expect(total).toBe(available + checkedOut + retired);
    // The foreign custodian sees only its own two assets (BR-05).
    expect(await counts(foreignCustodian)).toEqual({ total: 2, available: 1, checkedOut: 1, retired: 0 });
  });

  it("TS-17-02 AC-17-2 [RED]: borrower 403, anonymous 401, query parameters 400", async () => {
    const forbidden = await summary(borrower);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.error.code).toBe("FORBIDDEN");
    const anonymous = await request(app).get("/api/inventory/summary");
    expect(anonymous.status).toBe(401);
    expect(anonymous.body.error.code).toBe("UNAUTHENTICATED");
    const withQuery = await request(app).get("/api/inventory/summary?custodian=all").set("Cookie", custodian.cookie);
    expect(withQuery.status).toBe(400);
    expect(withQuery.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("TS-17-03 AC-17-3 [RED]: checkout, return, create and retire each move exactly one asset between the right buckets", async () => {
    const assetId = await asset(custodian, "Summary delta");
    const start = await counts(custodian);
    const delta = (after: Summary) => ({ total: after.total - start.total, available: after.available - start.available,
      checkedOut: after.checkedOut - start.checkedOut, retired: after.retired - start.retired });

    const loanId = await checkOut(assetId);
    expect(delta(await counts(custodian))).toEqual({ total: 0, available: -1, checkedOut: 1, retired: 0 });

    expect((await post(custodian, `/loans/${loanId}/return`)).status).toBe(200);
    expect(delta(await counts(custodian))).toEqual({ total: 0, available: 0, checkedOut: 0, retired: 0 });

    const createdId = `F17-NEW-${randomUUID().slice(0, 12).toUpperCase()}`;
    assetIds.push(createdId);
    const created = await post(custodian, "/assets", { assetId: createdId, name: "Created", category: "Camera", description: "Synthetic" });
    expect(created.status).toBe(201);
    expect(delta(await counts(custodian))).toEqual({ total: 1, available: 1, checkedOut: 0, retired: 0 });

    expect((await post(custodian, `/assets/${createdId}/retire`)).status).toBe(200);
    expect(delta(await counts(custodian))).toEqual({ total: 1, available: 0, checkedOut: 0, retired: 1 });
    expect(await counts(custodian)).toEqual(await fromList(custodian));
  });
});
