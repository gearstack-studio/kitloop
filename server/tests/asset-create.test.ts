// FEAT-07 asset creation (FR-14, BR-03, BR-05, NFR-03, NFR-05). STS TS-14-01..09 in docs/sprints/sprint-3/FEAT-07-asset-create.md.
import request from "supertest";
import { Role } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/db.js";
import { hashPassword } from "../src/password.js";

const origin = "http://localhost:5173";
const password = "synthetic-asset-password";
const assetIds: string[] = [];
const userIds: string[] = [];
type Session = { id: string; cookie: string; csrf: string };
let custodian: Session, otherCustodian: Session, borrower: Session;

/** Synthetic Asset ID in the contract format, e.g. T-1A2B3C4D-CAM. Registered for cleanup. */
function newId(suffix = "CAM") {
  const id = `T-${randomUUID().slice(0, 8).toUpperCase()}-${suffix}`;
  assetIds.push(id);
  return id;
}
const validBody = (assetId: string) => ({ assetId, name: "Field camera", category: "Camera", description: "Synthetic test asset" });

async function session(role: Role): Promise<Session> {
  const user = await prisma.user.create({ data: { username: `asset-${randomUUID()}`, role, passwordHash: await hashPassword(password) } });
  userIds.push(user.id);
  const result = await request(app).post("/api/auth/login").set("Origin", origin).send({ username: user.username, password });
  expect(result.status).toBe(200);
  return { id: user.id, cookie: result.headers["set-cookie"][0].split(";")[0], csrf: result.headers["x-csrf-token"] };
}
function create(who: Session | null, body: unknown, headers: Record<string, string> = {}) {
  let call = request(app).post("/api/assets");
  const all: Record<string, string> = { Origin: origin, ...(who ? { Cookie: who.cookie, "X-CSRF-Token": who.csrf } : {}), ...headers };
  for (const [name, value] of Object.entries(all)) if (value !== "") call = call.set(name, value);
  return call.send(body as object);
}
async function catalog(who: Session) {
  const response = await request(app).get("/api/assets").set("Cookie", who.cookie);
  expect(response.status).toBe(200);
  return response.body as { assetId: string; available: boolean }[];
}
const rowCount = (assetId: string) => prisma.asset.count({ where: { assetId } });
const assignments = (assetId: string) => prisma.custodianAsset.findMany({ where: { assetId } });

beforeAll(async () => {
  custodian = await session(Role.CUSTODIAN);
  otherCustodian = await session(Role.CUSTODIAN);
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

describe("FEAT-07 asset creation: POST /api/assets (PostgreSQL)", () => {
  it("TS-14-01 AC-14-1: a custodian creates an asset; 201 catalog DTO, trimmed row, one assignment to the creator", async () => {
    const assetId = newId();
    const response = await create(custodian, { assetId: `  ${assetId} `, name: "  Field camera ", category: " Camera ", description: " Synthetic test asset  " });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ assetId, name: "Field camera", category: "Camera", description: "Synthetic test asset", available: true });
    const row = await prisma.asset.findUniqueOrThrow({ where: { assetId } });
    expect(row).toMatchObject({ name: "Field camera", category: "Camera", description: "Synthetic test asset", retiredAt: null });
    expect((await assignments(assetId)).map(a => a.custodianId)).toEqual([custodian.id]);
  });

  it("TS-14-02 AC-14-2: the new asset is listed as available for a borrower and a custodian", async () => {
    const assetId = newId();
    expect((await create(custodian, validBody(assetId))).status).toBe(201);
    for (const who of [borrower, otherCustodian]) {
      expect((await catalog(who)).find(item => item.assetId === assetId)).toMatchObject({ assetId, available: true });
    }
  });

  it("TS-14-03 AC-14-3: a duplicate Asset ID, also of a retired asset, is 409 ASSET_ID_TAKEN and changes nothing", async () => {
    const assetId = newId();
    expect((await create(custodian, validBody(assetId))).status).toBe(201);
    const duplicate = await create(otherCustodian, { ...validBody(assetId), name: "Different name" });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("ASSET_ID_TAKEN");
    expect(duplicate.body.error.fields).toEqual({ assetId: "This Asset ID already exists" });
    expect((await prisma.asset.findUniqueOrThrow({ where: { assetId } })).name).toBe("Field camera");
    expect((await assignments(assetId)).map(a => a.custodianId)).toEqual([custodian.id]);

    const retiredId = newId("OLD");
    await prisma.asset.create({ data: { ...validBody(retiredId), retiredAt: new Date() } });
    const reuse = await create(custodian, validBody(retiredId));
    expect(reuse.status).toBe(409);
    expect(reuse.body.error.code).toBe("ASSET_ID_TAKEN");
    expect(await assignments(retiredId)).toEqual([]);
  });

  const invalid: [string, (id: string) => unknown, string][] = [
    ["missing assetId", id => { const { assetId: _omit, ...rest } = validBody(id); return rest; }, "assetId"],
    ["missing name", id => { const { name: _omit, ...rest } = validBody(id); return rest; }, "name"],
    ["missing category", id => { const { category: _omit, ...rest } = validBody(id); return rest; }, "category"],
    ["missing description", id => { const { description: _omit, ...rest } = validBody(id); return rest; }, "description"],
    ["blank name", id => ({ ...validBody(id), name: "   " }), "name"],
    ["name over 200", id => ({ ...validBody(id), name: "n".repeat(201) }), "name"],
    ["category over 100", id => ({ ...validBody(id), category: "c".repeat(101) }), "category"],
    ["description over 1000", id => ({ ...validBody(id), description: "d".repeat(1001) }), "description"],
    ["non-string name", id => ({ ...validBody(id), name: 42 }), "name"],
    ["lower-case Asset ID", id => ({ ...validBody(id), assetId: id.toLowerCase() }), "assetId"],
    ["Asset ID with a space", id => ({ ...validBody(id), assetId: id.replace("-", " ") }), "assetId"],
    ["Asset ID with an underscore", id => ({ ...validBody(id), assetId: id.replace("-", "_") }), "assetId"],
    ["Asset ID with a double hyphen", id => ({ ...validBody(id), assetId: id.replace("-", "--") }), "assetId"],
    ["Asset ID with a trailing hyphen", id => ({ ...validBody(id), assetId: `${id}-` }), "assetId"],
    ["Asset ID under 3", () => ({ ...validBody("AB"), assetId: "AB" }), "assetId"],
    ["Asset ID over 40", () => ({ ...validBody("X"), assetId: "A".repeat(41) }), "assetId"],
    ["unknown key", id => ({ ...validBody(id), retiredAt: null }), "retiredAt"],
  ];
  for (const [label, body, field] of invalid) {
    it(`TS-14-04 AC-14-4: ${label} gets 400 VALIDATION_ERROR with fields.${field} and writes nothing`, async () => {
      const id = newId();
      const submitted = body(id) as { assetId?: unknown };
      const response = await create(custodian, submitted);
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
      expect(response.body.error.fields).toHaveProperty(field);
      // Review F-05 on #118: check the ID that was actually submitted (and its trimmed form), not only the generated one.
      for (const candidate of new Set([id, ...(typeof submitted.assetId === "string" ? [submitted.assetId, submitted.assetId.trim()] : [])])) {
        expect(await rowCount(candidate)).toBe(0);
        expect(await prisma.custodianAsset.count({ where: { assetId: candidate } })).toBe(0);
      }
    });
  }

  it("TS-14-04 AC-14-4 (review F-01): an own \"__proto__\" key sent as raw JSON is rejected as unknown and writes nothing", async () => {
    const assetId = newId("PROTO");
    // A raw body: JSON.parse turns "__proto__" into an own key, which an object literal in the test would not.
    const raw = `{"assetId":"${assetId}","name":"Field camera","category":"Camera","description":"Synthetic test asset","__proto__":{"x":1}}`;
    const response = await request(app).post("/api/assets").set("Origin", origin).set("Cookie", custodian.cookie)
      .set("X-CSRF-Token", custodian.csrf).set("Content-Type", "application/json").send(raw);
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(Object.prototype.hasOwnProperty.call(response.body.error.fields, "__proto__")).toBe(true);
    expect(await rowCount(assetId)).toBe(0);
    expect(await prisma.custodianAsset.count({ where: { assetId } })).toBe(0);
  });

  it("TS-14-04 AC-14-4: an array body gets 400 VALIDATION_ERROR and writes nothing", async () => {
    const before = await prisma.asset.count();
    const response = await create(custodian, [validBody(newId())]);
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(await prisma.asset.count()).toBe(before);
  });

  it("TS-14-05 AC-14-4: every invalid field is reported at once", async () => {
    const response = await create(custodian, { assetId: "bad id", name: "", category: 7, description: "d".repeat(1001) });
    expect(response.status).toBe(400);
    expect(Object.keys(response.body.error.fields).sort()).toEqual(["assetId", "category", "description", "name"]);
  });

  it("TS-14-06 AC-14-1/4: boundary lengths are accepted (Asset ID 3 and 40; name 200, category 100, description 1000)", async () => {
    const short = `T${randomUUID().slice(0, 2).toUpperCase()}`;
    const long = `T-${randomUUID().replace(/-/g, "").toUpperCase()}`.padEnd(40, "X").slice(0, 40);
    assetIds.push(short, long);
    expect((await create(custodian, validBody(short))).status).toBe(201);
    expect((await create(custodian, { assetId: long, name: "n".repeat(200), category: "c".repeat(100), description: "d".repeat(1000) })).status).toBe(201);
  });

  it("TS-14-06 AC-14-1/4 (r1.1): the length is checked after trimming, so a padded 200-character name is accepted and stored trimmed", async () => {
    const assetId = newId("PAD");
    const name = "n".repeat(200);
    const response = await create(custodian, { ...validBody(assetId), name: `  ${name}  ` });
    expect(response.status).toBe(201);
    expect((await prisma.asset.findUniqueOrThrow({ where: { assetId } })).name).toBe(name);
  });

  it("TS-14-07 AC-14-5: borrower 403, anonymous 401, bad Origin 403, missing CSRF 403; nothing written", async () => {
    const id = newId();
    expect((await create(borrower, validBody(id))).status).toBe(403);
    expect((await create(null, validBody(id))).status).toBe(401);
    const badOrigin = await create(custodian, validBody(id), { Origin: "https://evil.example" });
    expect(badOrigin.status).toBe(403);
    expect(badOrigin.body.error.code).toBe("FORBIDDEN_ORIGIN");
    const noCsrf = await create(custodian, validBody(id), { "X-CSRF-Token": "" });
    expect(noCsrf.status).toBe(403);
    expect(noCsrf.body.error.code).toBe("INVALID_CSRF");
    // Review F-06 on #118: a wrong token and a JSON primitive are rejected for this endpoint too.
    const wrongCsrf = await create(custodian, validBody(id), { "X-CSRF-Token": "not-the-session-token" });
    expect(wrongCsrf.status).toBe(403);
    expect(wrongCsrf.body.error.code).toBe("INVALID_CSRF");
    const primitive = await request(app).post("/api/assets").set("Origin", origin).set("Cookie", custodian.cookie)
      .set("X-CSRF-Token", custodian.csrf).set("Content-Type", "application/json").send("1");
    expect(primitive.status).toBe(400);
    expect(primitive.body.error.code).toBe("INVALID_JSON");
    expect(await rowCount(id)).toBe(0);
  });

  it("TS-14-08 AC-14-6: two simultaneous creates of one Asset ID: one 201, one 409, one row, the winner's assignment only", async () => {
    const assetId = newId();
    const results = await Promise.all([create(custodian, validBody(assetId)), create(otherCustodian, validBody(assetId))]);
    expect(results.map(r => r.status).sort()).toEqual([201, 409]);
    expect(results.find(r => r.status === 409)!.body.error.code).toBe("ASSET_ID_TAKEN");
    expect(await rowCount(assetId)).toBe(1);
    // Review F-04 on #118: the single assignment belongs to the caller whose response was 201.
    const winner = [custodian, otherCustodian][results.findIndex(r => r.status === 201)];
    expect((await assignments(assetId)).map(a => a.custodianId)).toEqual([winner.id]);
  });

  it("TS-14-09 AC-14-7: the new asset can be requested and checked out by its creator; an unassigned custodian cannot", async () => {
    const assetId = newId();
    expect((await create(custodian, validBody(assetId))).status).toBe(201);
    const requested = await request(app).post("/api/requests").set("Origin", origin)
      .set("Cookie", borrower.cookie).set("X-CSRF-Token", borrower.csrf).send({ assetId });
    expect(requested.status).toBe(201);

    const queue = async (who: Session) => (await request(app).get("/api/requests/pending").set("Cookie", who.cookie)).body as { id: string }[];
    expect((await queue(custodian)).some(item => item.id === requested.body.id)).toBe(true);
    expect((await queue(otherCustodian)).some(item => item.id === requested.body.id)).toBe(false);
    const dueAt = new Date(Date.now() + 2 * 86_400_000).toISOString();
    const checkout = (who: Session) => request(app).post(`/api/requests/${requested.body.id}/checkout`).set("Origin", origin)
      .set("Cookie", who.cookie).set("X-CSRF-Token", who.csrf).send({ assetId, dueAt });
    expect((await checkout(otherCustodian)).status).toBe(404);
    expect((await checkout(custodian)).status).toBe(201);
    expect((await catalog(borrower)).find(item => item.assetId === assetId)).toMatchObject({ available: false });
  });
});
