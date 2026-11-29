// FEAT-05 STS TS-05R-07 (AC-05R-6, NFR-05): a returned loan reads back identically after an API restart.
// Evidence script, not part of `npm test`. It writes only synthetic fixtures to the dedicated TEST database named in
// server/.env.test (the name must contain "test"), and removes them afterwards.
//
//   cd server && npx tsx ../artifacts/deliverable-2/part-b/feat05-restart-readback.mjs
//
// Deviation from the contract wording: the STS says `docker compose restart api`; this script restarts the API *process*
// (kill, then start a fresh `src/index.ts`) against the same PostgreSQL database, which exercises the same property
// (nothing is held in API memory) without building the Compose images. Exit 0 = PASS, 1 = FAIL, 2 = refused.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { randomBytes, randomUUID } from "node:crypto";
import path from "node:path";
import { pathToFileURL } from "node:url";

const serverDir = process.cwd();
const req = createRequire(path.join(serverDir, "package.json"));
req("dotenv").config({ path: path.join(serverDir, ".env.test"), override: true, quiet: true });
const dbName = new URL(process.env.DATABASE_URL ?? "postgresql://x/none").pathname;
if (!/test/i.test(dbName)) { console.error(`Refusing: ${dbName} is not a dedicated test database`); process.exit(2); }
const { PrismaClient, Role, RequestStatus } = req("@prisma/client");
const { hashPassword } = await import(pathToFileURL(path.join(serverDir, "src", "password.ts")).href);

const PORT = Number(process.env.FEAT05_RESTART_PORT ?? 3110);
const ORIGIN = process.env.APP_ORIGIN;
const BASE = `http://127.0.0.1:${PORT}/api`;
const db = new PrismaClient();
const pw = randomBytes(12).toString("hex");
const tag = randomUUID().slice(0, 8);
const log = (...a) => console.log(new Date().toISOString(), ...a);

function startApi() {
  const child = spawn(process.execPath, [path.join(serverDir, "node_modules/tsx/dist/cli.mjs"), "src/index.ts"],
    { cwd: serverDir, env: { ...process.env, PORT: String(PORT) }, stdio: "ignore" });
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const poll = async () => {
      try { if ((await fetch(`${BASE}/health`)).ok) return resolve(child); } catch { /* not up yet */ }
      if (Date.now() - started > 30_000) return reject(new Error("API did not start"));
      setTimeout(poll, 300);
    };
    poll();
  });
}
async function login(username) {
  const r = await fetch(`${BASE}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN },
    body: JSON.stringify({ username, password: pw }) });
  if (r.status !== 200) throw new Error(`login ${username}: ${r.status}`);
  return r.headers.get("set-cookie").split(";")[0];
}
const get = async (cookie, p) => { const r = await fetch(`${BASE}${p}`, { headers: { Cookie: cookie } }); return { status: r.status, body: await r.json() }; };
const pick = (l) => l && { status: l.status, checkedOutAt: l.checkedOutAt, dueAt: l.dueAt, returnedAt: l.returnedAt, returnCustodianId: l.returnCustodianId, keys: Object.keys(l).sort().join(",") };

const ids = [];
const assetId = `F05-RESTART-${tag}`;
let api;
try {
  for (const [name, role] of [[`f05r.borrower.${tag}`, Role.BORROWER], [`f05r.other.${tag}`, Role.BORROWER], [`f05r.custodian.${tag}`, Role.CUSTODIAN]]) {
    ids.push((await db.user.create({ data: { username: name, role, passwordHash: await hashPassword(pw) } })).id);
  }
  const [borrowerId, , custodianId] = ids;
  await db.asset.create({ data: { assetId, name: "Restart readback camera", category: "Camera", description: "Synthetic FEAT-05 fixture",
    custodianAssets: { create: { custodianId } } } });
  const checkedOutAt = new Date("2026-11-20T09:00:00.000Z");
  const request = await db.borrowRequest.create({ data: { borrowerId, assetId, status: RequestStatus.CHECKED_OUT, submittedAt: new Date("2026-11-20T08:00:00.000Z") } });
  const loan = await db.loan.create({ data: { requestId: request.id, assetId, borrowerId, checkoutCustodianId: custodianId, checkedOutAt,
    dueAt: new Date("2026-11-22T09:00:00.000Z"), returnedAt: new Date("2026-11-21T15:30:00.000Z"), returnCustodianId: custodianId } });
  log("fixture: returned loan", loan.id, "in", dbName.slice(1));

  api = await startApi(); log("API #1 pid", api.pid);
  const borrower = await login(`f05r.borrower.${tag}`), other = await login(`f05r.other.${tag}`), custodian = await login(`f05r.custodian.${tag}`);
  const before = { list: pick((await get(borrower, "/loans/mine")).body.find(l => l.id === loan.id)), detail: pick((await get(borrower, `/loans/${loan.id}`)).body) };
  api.kill(); await new Promise(r => api.once("exit", r)); log("API #1 stopped");

  api = await startApi(); log("API #2 pid", api.pid);
  const after = { list: pick((await get(borrower, "/loans/mine")).body.find(l => l.id === loan.id)), detail: pick((await get(borrower, `/loans/${loan.id}`)).body) };
  const foreign = (await get(other, `/loans/${loan.id}`)).status;
  const custodianMine = (await get(custodian, "/loans/mine")).status;
  const row = { returnedAt: loan.returnedAt.toISOString(), returnCustodianId: loan.returnCustodianId };

  console.log(JSON.stringify({ before, after, row, foreignBorrowerDetail: foreign, custodianMine }, null, 2));
  const same = JSON.stringify(before) === JSON.stringify(after);
  const pass = same && after.list?.status === "RETURNED" && after.list.returnedAt === row.returnedAt
    && after.list.returnCustodianId === row.returnCustodianId && after.detail.returnedAt === row.returnedAt
    && foreign === 404 && custodianMine === 403;
  log("TS-05R-07 restart readback:", pass ? "PASS" : "FAIL");
  process.exitCode = pass ? 0 : 1;
} finally {
  if (api && api.exitCode === null) api.kill();
  await db.loan.deleteMany({ where: { assetId } });
  await db.borrowRequest.deleteMany({ where: { assetId } });
  await db.custodianAsset.deleteMany({ where: { assetId } });
  await db.asset.deleteMany({ where: { assetId } });
  await db.session.deleteMany({ where: { userId: { in: ids } } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
}
