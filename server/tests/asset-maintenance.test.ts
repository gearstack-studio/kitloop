// FEAT-07 edit and retire (FR-15, BR-13, BR-05, NFR-01, NFR-03, NFR-06). STS TS-15-01 to TS-15-06 in
// docs/sprints/sprint-3/sprint-3-contracts.md §2, plus GET /api/inventory/assets (§4, used by the FR-15 UI).
import request from "supertest";
import { RequestCloseReason, RequestStatus, Role } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/db.js";
import { hashPassword } from "../src/password.js";

const origin = "http://localhost:5173";
const password = "synthetic-fr15-password";
const DAY = 86_400_000;
const assetIds: string[] = [];
const userIds: string[] = [];
type Session = { id: string; username: string; cookie: string; csrf: string };
let custodian: Session, otherCustodian: Session, foreignCustodian: Session, borrower: Session, otherBorrower: Session;

async function session(role: Role): Promise<Session> {
  const user = await prisma.user.create({ data: { username: `f15-${randomUUID()}`, role, passwordHash: await hashPassword(password) } });
  userIds.push(user.id);
  const result = await request(app).post("/api/auth/login").set("Origin", origin).send({ username: user.username, password });
  expect(result.status).toBe(200);
  return { id: user.id, username: user.username, cookie: result.headers["set-cookie"][0].split(";")[0], csrf: result.headers["x-csrf-token"] };
}

/** An asset assigned to `custodian` and `otherCustodian` (not `foreignCustodian`). */
async function asset(name = "Retire camera") {
  const assetId = `F15-${randomUUID().slice(0, 18).toUpperCase()}`;
  assetIds.push(assetId);
  await prisma.asset.create({ data: { assetId, name, category: "Camera", description: "Synthetic FR-15 fixture",
    custodianAssets: { create: [{ custodianId: custodian.id }, { custodianId: otherCustodian.id }] } } });
  return assetId;
}

const post = (who: Session | null, path: string, body?: unknown, csrf = true) => {
  let call = request(app).post(`/api${path}`).set("Origin", origin);
  if (who) call = call.set("Cookie", who.cookie);
  if (who && csrf) call = call.set("X-CSRF-Token", who.csrf);
  return body === undefined ? call.send() : call.send(body as object);
};
const patch = (who: Session | null, assetId: string, body: unknown) => {
  let call = request(app).patch(`/api/assets/${assetId}`).set("Origin", origin);
  if (who) call = call.set("Cookie", who.cookie).set("X-CSRF-Token", who.csrf);
  return call.send(body as object);
};
const retire = (who: Session | null, assetId: string, body?: unknown) => post(who, `/assets/${assetId}/retire`, body);
const submit = (who: Session, assetId: string) => post(who, "/requests", { assetId });
const checkout = (requestId: string, assetId: string) =>
  post(custodian, `/requests/${requestId}/checkout`, { assetId, dueAt: new Date(Date.now() + 3 * DAY).toISOString() });
const assetRow = (assetId: string) => prisma.asset.findUniqueOrThrow({ where: { assetId } });
async function catalogIds() {
  const catalog = await request(app).get("/api/assets").set("Cookie", otherBorrower.cookie);
  expect(catalog.status).toBe(200);
  return (catalog.body as { assetId: string }[]).map(item => item.assetId);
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

describe("FR-15 edit: PATCH /api/assets/:assetId (PostgreSQL)", () => {
  it("TS-15-01 AC-15-1 [RED]: valid padded edit returns the trimmed catalog DTO plus `retired`, persisted and in the catalog", async () => {
    const assetId = await asset();
    const response = await patch(custodian, assetId, { name: "  Edited camera  ", category: " Video ", description: " New text " });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ assetId, name: "Edited camera", category: "Video", description: "New text", available: true, retired: false });
    expect(await assetRow(assetId)).toMatchObject({ name: "Edited camera", category: "Video", description: "New text", retiredAt: null });
    const catalog = await request(app).get("/api/assets").set("Cookie", borrower.cookie);
    expect(catalog.body.find((item: { assetId: string }) => item.assetId === assetId)).toMatchObject({ name: "Edited camera" });
  });

  it("TS-15-01 AC-15-1 [PRES]: a partial edit changes only the supplied field", async () => {
    const assetId = await asset("Partial camera");
    const response = await patch(otherCustodian, assetId, { category: "Lens" });
    expect(response.status).toBe(200);
    expect(await assetRow(assetId)).toMatchObject({ name: "Partial camera", category: "Lens", description: "Synthetic FR-15 fixture" });
  });

  it("TS-15-01 AC-15-1 [RED]: every invalid field is reported at once, Asset ID and unknown keys included; nothing changes", async () => {
    const assetId = await asset();
    const before = await assetRow(assetId);
    const response = await patch(custodian, assetId, { name: "   ", category: "x".repeat(101), description: "", assetId: "NEW-ID", owner: "me" });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(Object.keys(response.body.error.fields).sort()).toEqual(["assetId", "category", "description", "name", "owner"]);
    expect(await assetRow(assetId)).toEqual(before);
  });

  it("TS-15-01 AC-15-1 [PRES]: an empty body or a non-object is rejected without writes", async () => {
    const assetId = await asset();
    const before = await assetRow(assetId);
    for (const body of [{}, [], "name"]) {
      const response = await patch(custodian, assetId, body);
      expect(response.status).toBe(400);
    }
    expect(await assetRow(assetId)).toEqual(before);
  });

  it("TS-15-01 AC-15-1 [PRES]: foreign custodian and unknown ID 404, borrower 403, anonymous 401; nothing changes", async () => {
    const assetId = await asset();
    const before = await assetRow(assetId);
    expect((await patch(foreignCustodian, assetId, { name: "Foreign" })).status).toBe(404);
    expect((await patch(custodian, "NO-SUCH-ASSET-15", { name: "Ghost" })).status).toBe(404);
    expect((await patch(borrower, assetId, { name: "Borrower" })).status).toBe(403);
    expect((await patch(null, assetId, { name: "Anon" })).status).toBe(401);
    expect(await assetRow(assetId)).toEqual(before);
  });
});

describe("FR-15 retire: POST /api/assets/:assetId/retire (PostgreSQL)", () => {
  it("TS-15-02 AC-15-2 [RED]: retire with no loan → 200 retired; leaves the catalog; requests and checkout rejected; PENDING declined", async () => {
    const assetId = await asset();
    const earlier = await submit(borrower, assetId);
    expect(earlier.status).toBe(201);
    const response = await retire(custodian, assetId);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ assetId, retired: true, available: false, declinedRequests: 1 });
    expect((await assetRow(assetId)).retiredAt).not.toBeNull();
    expect(await catalogIds()).not.toContain(assetId);

    const later = await submit(otherBorrower, assetId);
    expect(later.status).toBe(409);
    expect(later.body.error.code).toBe("ASSET_UNAVAILABLE");

    const closed = await prisma.borrowRequest.findUniqueOrThrow({ where: { id: earlier.body.id } });
    expect(closed).toMatchObject({ status: RequestStatus.DECLINED, closeReason: RequestCloseReason.ASSET_RETIRED, closedById: custodian.id });
    expect(closed.closedAt).not.toBeNull();
    // Re-open the request to prove checkout itself enforces BR-13, not only the closed status.
    await prisma.borrowRequest.update({ where: { id: earlier.body.id },
      data: { status: RequestStatus.PENDING, closeReason: null, closedAt: null, closedById: null } });
    const blocked = await checkout(earlier.body.id, assetId);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe("ASSET_UNAVAILABLE");
    expect(await prisma.loan.count({ where: { assetId } })).toBe(0);
  });

  it("TS-15-03 AC-15-3 [RED]: retire with an active loan → 409 ASSET_HAS_ACTIVE_LOAN, unchanged; after the return it succeeds", async () => {
    const assetId = await asset();
    const created = await submit(borrower, assetId);
    const loan = await checkout(created.body.id, assetId);
    expect(loan.status).toBe(201);
    const blocked = await retire(custodian, assetId);
    expect(blocked.status).toBe(409);
    expect(blocked.body.error.code).toBe("ASSET_HAS_ACTIVE_LOAN");
    expect((await assetRow(assetId)).retiredAt).toBeNull();
    expect((await post(custodian, `/loans/${loan.body.id}/return`)).status).toBe(200);
    const retired = await retire(custodian, assetId);
    expect(retired.status).toBe(200);
    expect(retired.body).toMatchObject({ retired: true, declinedRequests: 0 });
  });

  it("TS-15-04 AC-15-4 [RED]: a repeated retire → 409 ASSET_ALREADY_RETIRED and the first retiredAt is kept", async () => {
    const assetId = await asset();
    expect((await retire(custodian, assetId)).status).toBe(200);
    const first = (await assetRow(assetId)).retiredAt;
    const again = await retire(otherCustodian, assetId);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe("ASSET_ALREADY_RETIRED");
    expect((await assetRow(assetId)).retiredAt).toEqual(first);
  });

  it("TS-15-01/02 AC-15-1 [RED]: retire access: foreign custodian and unknown 404, borrower 403, anonymous 401, no CSRF 403, body 400", async () => {
    const assetId = await asset();
    expect((await retire(foreignCustodian, assetId)).status).toBe(404);
    expect((await retire(custodian, "NO-SUCH-ASSET-15")).status).toBe(404);
    expect((await retire(borrower, assetId)).status).toBe(403);
    expect((await retire(null, assetId)).status).toBe(401);
    expect((await post(custodian, `/assets/${assetId}/retire`, undefined, false)).status).toBe(403);
    expect((await retire(custodian, assetId, { retiredAt: "2020-01-01T00:00:00Z" })).status).toBe(400);
    expect((await assetRow(assetId)).retiredAt).toBeNull();
  });

  it("TS-15-05 AC-15-5 [RED]: concurrent retire+checkout and retire+return never leave a retired asset with an active loan (×10)", async () => {
    for (let round = 0; round < 10; round++) {
      // retire vs checkout of a pending request
      const a = await asset();
      const pending = await submit(borrower, a);
      const [r1, c1] = await Promise.all([retire(custodian, a), checkout(pending.body.id, a)]);
      expect([200, 409]).toContain(r1.status);
      expect([201, 409]).toContain(c1.status);
      // retire vs return of an active loan
      const b = await asset();
      const toLoan = await submit(borrower, b);
      const loan = await checkout(toLoan.body.id, b);
      expect(loan.status).toBe(201);
      const [r2, ret] = await Promise.all([retire(custodian, b), post(custodian, `/loans/${loan.body.id}/return`)]);
      expect([200, 409]).toContain(r2.status);
      expect(ret.status).toBe(200);
      for (const assetId of [a, b]) {
        const row = await assetRow(assetId);
        const active = await prisma.loan.count({ where: { assetId, returnedAt: null } });
        expect(row.retiredAt !== null && active > 0).toBe(false);
      }
    }
  }, 60_000);

  it("TS-15-05 AC-15-5 / BR-13 [RED]: concurrent retire and request submission never leave a PENDING request on a retired asset (×10)", async () => {
    for (let round = 0; round < 10; round++) {
      const assetId = await asset();
      const [r, s] = await Promise.all([retire(custodian, assetId), submit(borrower, assetId)]);
      expect(r.status).toBe(200);
      expect([201, 409]).toContain(s.status);
      expect(await prisma.borrowRequest.count({ where: { assetId, status: RequestStatus.PENDING } })).toBe(0);
    }
  }, 60_000);

  it("TS-15-05 contract §2 concurrency [RED] (review F-04 on #132): a checkout that waited while the asset was retired gets 409 ASSET_UNAVAILABLE", async () => {
    const assetId = await asset();
    const pendingRequest = await submit(borrower, assetId);
    expect(pendingRequest.status).toBe(201);
    let pending: Promise<request.Response> | undefined;
    // The test transaction plays the retire: it holds the asset lock while the checkout queues behind it, then sets
    // retiredAt and commits. The checkout's Serializable snapshot predates that commit, so it fails with 40001 / P2034.
    await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT "assetId" FROM "Asset" WHERE "assetId" = ${assetId} FOR UPDATE`;
      pending = Promise.resolve(checkout(pendingRequest.body.id, assetId));
      const deadline = Date.now() + 3000;
      for (;;) {
        const [{ waiting }] = await prisma.$queryRaw<{ waiting: number }[]>`
          SELECT count(*)::int AS waiting FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock' AND query ILIKE '%FOR UPDATE%'`;
        if (waiting > 0) break;
        if (Date.now() > deadline) throw new Error("the checkout never waited on the asset row lock");
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      await tx.asset.update({ where: { assetId }, data: { retiredAt: new Date() } });
    }, { timeout: 15_000 });
    const response = await pending!;
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("ASSET_UNAVAILABLE");
    expect(await prisma.loan.count({ where: { assetId } })).toBe(0);
  }, 20_000);

  it("TS-15-06 AC-15-1/5 [RED]: retire waits on the asset lock and re-checks scope under it (assignment removed: 404)", async () => {
    const assetId = await asset();
    let pending: Promise<request.Response> | undefined;
    await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT "assetId" FROM "Asset" WHERE "assetId" = ${assetId} FOR UPDATE`;
      pending = Promise.resolve(retire(custodian, assetId));
      const deadline = Date.now() + 3000;
      for (;;) {
        const [{ waiting }] = await prisma.$queryRaw<{ waiting: number }[]>`
          SELECT count(*)::int AS waiting FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock' AND query ILIKE '%FOR UPDATE%'`;
        if (waiting > 0) break;
        if (Date.now() > deadline) throw new Error("the retire never waited on the asset row lock");
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      await prisma.custodianAsset.deleteMany({ where: { custodianId: custodian.id, assetId } });
    }, { timeout: 15_000 });
    const response = await pending!;
    expect(response.status).toBe(404);
    expect((await assetRow(assetId)).retiredAt).toBeNull();
  }, 20_000);
});

describe("GET /api/inventory/assets (contract §4; the FR-15 custodian inventory list)", () => {
  it("FR-15 UI / AC-17-2 [RED]: lists only the caller's assigned assets, retired included, with assetState", async () => {
    const available = await asset("Inventory available");
    const retiredId = await asset("Inventory retired");
    expect((await retire(custodian, retiredId)).status).toBe(200);
    const foreign = `F15-FOREIGN-${randomUUID().slice(0, 8).toUpperCase()}`;
    assetIds.push(foreign);
    await prisma.asset.create({ data: { assetId: foreign, name: "Foreign", category: "Camera", description: "Synthetic",
      custodianAssets: { create: { custodianId: foreignCustodian.id } } } });

    const list = await request(app).get("/api/inventory/assets").set("Cookie", custodian.cookie);
    expect(list.status).toBe(200);
    expect(list.headers["cache-control"]).toBe("no-store");
    const byId = new Map((list.body as { assetId: string }[]).map(item => [item.assetId, item]));
    expect(byId.get(available)).toEqual({ assetId: available, name: "Inventory available", category: "Camera", assetState: "AVAILABLE" });
    expect(byId.get(retiredId)).toMatchObject({ assetState: "RETIRED" });
    expect(byId.has(foreign)).toBe(false);
  });

  it("FR-15 UI / AC-17-2 [RED]: borrower 403, anonymous 401, query parameters 400", async () => {
    expect((await request(app).get("/api/inventory/assets").set("Cookie", borrower.cookie)).status).toBe(403);
    expect((await request(app).get("/api/inventory/assets")).status).toBe(401);
    expect((await request(app).get("/api/inventory/assets?all=1").set("Cookie", custodian.cookie)).status).toBe(400);
  });
});
