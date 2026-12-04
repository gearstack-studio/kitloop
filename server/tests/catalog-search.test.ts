import request from "supertest";
import { Role } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/db.js";
import { hashPassword } from "../src/password.js";

// FEAT-02 search and filter (FR-16): STS TS-16-01 to TS-16-03 in docs/sprints/sprint-3/sprint-3-contracts.md §3.
// Expected result sets are computed independently: the unfiltered catalog response filtered by a plain predicate.
const origin = "http://localhost:5173";
const password = "synthetic-test-password";
const s = randomUUID().slice(0, 8);
const S = s.toUpperCase();
const ids = {
  cam1: `S16-${S}-CAM1`, // available, category "Cam<s>"
  cam2: `S16-${S}-CAM2`, // available, category "cam<s>" (same category, different case)
  mic1: `S16-${S}-MIC1`, // checked out
  mic2: `S16-${S}-MIC2`, // only a returned loan: available
  ret1: `S16-${S}-RET1`, // retired
  tri1: `S16-${S}-TRI1`, // name contains a literal "%"
  lns1: `S16-${S}-LNS1`, // checked out, category "Optics<s>"
  und1: `S16-${S}-UND1`, // name contains a literal "_" (PR #133 review suggestion 2)
};
const fixtureIds = Object.values(ids);

let borrowerId: string;
let custodianId: string;
let cookie: string;

type Item = { assetId: string; name: string; category: string; description: string; available: boolean };
type Criteria = { q?: string; category?: string; available?: "true" | "false" };
const matches = (item: Item, c: Criteria) =>
  (c.q === undefined || item.assetId.toLowerCase().includes(c.q.toLowerCase()) || item.name.toLowerCase().includes(c.q.toLowerCase())) &&
  (c.category === undefined || item.category.toLowerCase() === c.category.toLowerCase()) &&
  (c.available === undefined || String(item.available) === c.available);

const get = (query: string, as = cookie) => request(app).get(`/api/assets${query}`).set("Cookie", as);
const qs = (c: Criteria) => "?" + new URLSearchParams(c as Record<string, string>).toString();
const fixtures = (body: Item[]) => body.filter(item => fixtureIds.includes(item.assetId)).map(item => item.assetId).sort();

async function loan(assetId: string, returned: boolean) {
  const req = await prisma.borrowRequest.create({ data: { assetId, borrowerId, status: "CHECKED_OUT" } });
  await prisma.loan.create({ data: {
    requestId: req.id, assetId, borrowerId, checkoutCustodianId: custodianId,
    checkedOutAt: new Date(Date.now() - 3_600_000), dueAt: new Date(Date.now() + 86_400_000),
    ...(returned ? { returnedAt: new Date(), returnCustodianId: custodianId } : {}),
  } });
}

beforeAll(async () => {
  const passwordHash = await hashPassword(password);
  const [borrower, custodian] = await Promise.all([
    prisma.user.create({ data: { username: `s16-borrower-${s}`, passwordHash, role: Role.BORROWER } }),
    prisma.user.create({ data: { username: `s16-custodian-${s}`, passwordHash, role: Role.CUSTODIAN } }),
  ]);
  borrowerId = borrower.id;
  custodianId = custodian.id;
  const asset = (assetId: string, name: string, category: string, extra: object = {}) =>
    prisma.asset.create({ data: { assetId, name, category, description: `Synthetic ${assetId}`, ...extra } });
  await asset(ids.cam1, `Mirrorless Camera ${s}`, `Cam${s}`);
  await asset(ids.cam2, `mirrorless camera ${s} spare`, `cam${s}`);
  await asset(ids.mic1, `Field Mic ${s}`, `Audio${s}`);
  await asset(ids.mic2, `Studio Mic ${s}`, `Audio${s}`);
  await asset(ids.ret1, `Retired Camera ${s}`, `Cam${s}`, { retiredAt: new Date() });
  await asset(ids.tri1, `Tripod 50% ${s}`, `Support${s}`);
  await asset(ids.lns1, `Cam${s} lens`, `Optics${s}`);
  await asset(ids.und1, `Patch_cable ${s}`, `Cable${s}`);
  await loan(ids.mic1, false);
  await loan(ids.mic2, true);
  await loan(ids.lns1, false);
  const login = await request(app).post("/api/auth/login").set("Origin", origin).send({ username: `s16-borrower-${s}`, password });
  expect(login.status).toBe(200);
  cookie = (login.headers["set-cookie"] as unknown as string[])[0].split(";")[0];
});

afterAll(async () => {
  await prisma.session.deleteMany({ where: { userId: { in: [borrowerId, custodianId] } } });
  await prisma.loan.deleteMany({ where: { assetId: { in: fixtureIds } } });
  await prisma.borrowRequest.deleteMany({ where: { assetId: { in: fixtureIds } } });
  await prisma.asset.deleteMany({ where: { assetId: { in: fixtureIds } } });
  await prisma.user.deleteMany({ where: { id: { in: [borrowerId, custodianId] } } });
  await prisma.$disconnect();
});

describe("FR-16 catalog search and filter API", () => {
  const grid: Criteria[] = [
    { q: s }, { q: S }, { q: `${S}-cam1`.toLowerCase() }, { q: "MIRRORLESS" }, { q: "50%" }, { q: "%" }, { q: "_" }, { q: `retired camera ${s}` },
    { category: `CAM${s}` }, { category: `audio${s}` }, { category: "Cam" }, { category: `Optics${s}` },
    { available: "true" }, { available: "false" },
    { q: s, category: `Audio${s}`, available: "false" }, { q: "mic", available: "true" }, { q: "camera", category: `cam${s}`, available: "true" },
    { q: s, available: "false" }, { category: `Cam${s}`, available: "false" },
  ];

  it("TS-16-01 AC-16-1/3 [RED]: every parameter alone and combined returns exactly the independently computed set, in catalog order", async () => {
    const all = await get("");
    expect(all.status).toBe(200);
    for (const criteria of grid) {
      const response = await get(qs(criteria));
      expect(response.status, JSON.stringify(criteria)).toBe(200);
      const expected = (all.body as Item[]).filter(item => matches(item, criteria));
      // Same items, same order, same DTO as the unfiltered catalog: nothing extra, nothing missing.
      expect(response.body, JSON.stringify(criteria)).toEqual(expected);
    }
  });

  it("TS-16-01 AC-16-1/3 [RED]: fixture expectations (mixed case, Asset ID, wildcards literal, retired never shown)", async () => {
    const cases: [Criteria, string[]][] = [
      [{ q: s }, [ids.cam1, ids.cam2, ids.lns1, ids.mic1, ids.mic2, ids.tri1, ids.und1]],
      [{ q: `${S}-cam1`.toLowerCase() }, [ids.cam1]],
      [{ q: "50%" }, [ids.tri1]],
      [{ q: `retired camera ${s}` }, []],
      [{ category: `CAM${s}` }, [ids.cam1, ids.cam2]],
      [{ category: "Cam" }, []],
      [{ q: s, available: "false" }, [ids.lns1, ids.mic1]],
      [{ q: s, available: "true" }, [ids.cam1, ids.cam2, ids.mic2, ids.tri1, ids.und1]],
      [{ q: s, category: `Audio${s}`, available: "false" }, [ids.mic1]],
      [{ category: `Cam${s}`, available: "false" }, []],
    ];
    for (const [criteria, expected] of cases) {
      const response = await get(qs(criteria));
      expect(response.status, JSON.stringify(criteria)).toBe(200);
      expect(fixtures(response.body), JSON.stringify(criteria)).toEqual([...expected].sort());
    }
    // "%" and "_" are literal characters, not LIKE wildcards.
    const underscore = await get("?q=_");
    expect((underscore.body as Item[]).every(item => item.assetId.includes("_") || item.name.includes("_"))).toBe(true);
    // Not vacuous: the "_" fixture must be found, and nothing without "_" is.
    expect(fixtures(underscore.body)).toEqual([ids.und1]);
    const percent = await get("?q=%25");
    expect(fixtures(percent.body)).toEqual([ids.tri1]);
  });

  it("TS-16-02 AC-16-2 [RED]: invalid parameters give 400 VALIDATION_ERROR with fields; nothing else is returned", async () => {
    const cases: [string, string][] = [
      ["?q=", "q"],
      ["?q=%20%20", "q"],
      [`?q=${"a".repeat(81)}`, "q"],
      ["?available=yes", "available"],
      ["?available=TRUE", "available"],
      ["?available=", "available"],
      ["?category=", "category"],
      [`?category=${"c".repeat(101)}`, "category"],
      ["?foo=1", "foo"],
      ["?q=a&q=b", "q"],
      ["?category=a&category=b", "category"],
      ["?q[x]=1", "q[x]"],
    ];
    for (const [query, field] of cases) {
      const response = await get(query);
      expect(response.status, query).toBe(400);
      expect(response.body.error.code, query).toBe("VALIDATION_ERROR");
      expect(Object.keys(response.body.error.fields), query).toContain(field);
    }
    // Every invalid parameter is reported at once.
    const several = await get("?q=&available=maybe&foo=1");
    expect(several.status).toBe(400);
    expect(Object.keys(several.body.error.fields).sort()).toEqual(["available", "foo", "q"]);
    // The boundaries themselves are valid.
    expect((await get(`?q=${"a".repeat(80)}`)).status).toBe(200);
    expect((await get(`?category=${"c".repeat(100)}`)).status).toBe(200);
  });

  it("TS-16-02 AC-16-2 [PRES]: authentication still comes first (anonymous with parameters is 401)", async () => {
    const response = await request(app).get("/api/assets?q=cam&available=yes");
    expect(response.status).toBe(401);
  });

  it("TS-16-03 AC-16-2 [PRES]: no parameters gives the unchanged catalog DTO and order, retired excluded", async () => {
    const response = await get("");
    expect(response.status).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const body = response.body as Item[];
    for (const item of body) expect(Object.keys(item).sort()).toEqual(["assetId", "available", "category", "description", "name"]);
    expect(fixtures(body)).toEqual(fixtureIds.filter(id => id !== ids.ret1).sort());
    const rows = await prisma.asset.findMany({ where: { retiredAt: null }, orderBy: [{ name: "asc" }, { assetId: "asc" }], select: { assetId: true } });
    expect(body.map(item => item.assetId)).toEqual(rows.map(row => row.assetId));
  });
});
