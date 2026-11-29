// Deliverable 2 Part A (#100): Sprint 1 critical-journey continuity check through the real API.
// Usage: node sprint1-continuity-journey.mjs <phase>
//   phase "journey"  - runs the Sprint 1 request -> checkout journey and its rejections, writes state.json
//   phase "readback" - after an API restart, reads the persisted request/loan/availability back
// Env: API_BASE (default http://localhost:3200), APP_ORIGIN, DEMO_BORROWER_PASSWORD, DEMO_CUSTODIAN_PASSWORD.
// Uses only the synthetic seed accounts from server/prisma/seed.ts against a disposable local database.
// The journey writes requests, a loan and sessions, so API_BASE must be a plain-HTTP loopback API; anything else
// is refused before the first request is sent.
import { readFileSync, writeFileSync } from "node:fs";

const PHASES = ["journey", "readback"];
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function localTarget(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`API_BASE is not a valid URL: ${raw}`);
  }
  if (url.protocol !== "http:" || !LOOPBACK_HOSTS.has(url.hostname) || url.username || url.password ||
      (url.pathname !== "/" && url.pathname !== "") || url.search || url.hash) {
    throw new Error(`Refusing API_BASE ${raw}: this script mutates data and only targets a disposable local API ` +
      `(http://localhost|127.0.0.1|[::1][:port], no path).`);
  }
  return url.origin;
}

const phase = process.argv[2] ?? "journey";
if (!PHASES.includes(phase)) {
  console.error(`Unknown phase "${phase}". Use one of: ${PHASES.join(", ")}.`);
  process.exit(2);
}
let API;
try {
  API = localTarget(process.env.API_BASE ?? "http://localhost:3200");
} catch (error) {
  console.error(error.message);
  process.exit(2);
}
const ORIGIN = process.env.APP_ORIGIN ?? "http://localhost:5173";
const STATE = new URL("./state.json", import.meta.url);
const ASSET = "KL-CAM-001"; // assigned to custodian.demo only (BR-05)
const results = [];

function check(id, description, expected, actual, pass) {
  results.push({ id, description, expected, actual, pass });
  console.log(`${pass ? "PASS" : "FAIL"}  ${id}  ${description}\n      expected: ${expected}\n      actual:   ${actual}`);
}

async function call(session, method, path, body) {
  const headers = { Origin: ORIGIN, Accept: "application/json" };
  if (session?.cookie) headers.Cookie = session.cookie;
  if (session?.csrf) headers["X-CSRF-Token"] = session.csrf;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: response.status, json, headers: response.headers };
}

async function login(username, password) {
  const r = await call(null, "POST", "/api/auth/login", { username, password });
  const cookie = (r.headers.get("set-cookie") ?? "").split(";")[0];
  return { status: r.status, role: r.json?.user?.role, cookie, csrf: r.headers.get("x-csrf-token") };
}

const code = (r) => `${r.status} ${r.json?.error?.code ?? ""}`.trim();

async function journey() {
  const bp = process.env.DEMO_BORROWER_PASSWORD, cp = process.env.DEMO_CUSTODIAN_PASSWORD;
  const version = await call(null, "GET", "/api/version");
  console.log(`API version: ${JSON.stringify(version.json)}\n`);

  const anon = await call(null, "GET", "/api/requests/mine");
  check("C-01", "Anonymous user reads borrower requests (FR-03, BR-03)", "401", code(anon), anon.status === 401);

  const bad = await call(null, "POST", "/api/auth/login", { username: "borrower.demo", password: "wrong-password" });
  check("C-02", "Login with a wrong password (FR-01)", "401 INVALID_CREDENTIALS", code(bad), bad.status === 401);

  const borrower = await login("borrower.demo", bp);
  check("C-03", "Borrower signs in (FR-01)", "200 BORROWER + session cookie", `${borrower.status} ${borrower.role}`, borrower.status === 200 && borrower.role === "BORROWER" && !!borrower.cookie);

  const catalog = await call(borrower, "GET", "/api/assets");
  const before = catalog.json.find((a) => a.assetId === ASSET);
  check("C-04", `Catalog lists ${ASSET} as available (FR-04, FR-05)`, "available=true", `available=${before?.available}`, before?.available === true);

  const created = await call(borrower, "POST", "/api/requests", { assetId: ASSET });
  check("C-05", "Borrower submits a borrow request (FR-06)", "201 PENDING", `${created.status} ${created.json?.status}`, created.status === 201 && created.json?.status === "PENDING");
  const requestId = created.json?.id;

  const dup = await call(borrower, "POST", "/api/requests", { assetId: ASSET });
  check("C-06", "Second pending request for the same asset (BR-10)", "409 DUPLICATE_REQUEST", code(dup), dup.status === 409 && dup.json?.error?.code === "DUPLICATE_REQUEST");

  const mine = await call(borrower, "GET", "/api/requests/mine");
  const minePending = mine.json.find((r) => r.id === requestId);
  check("C-07", "Borrower retrieves the saved request (FR-07)", "request present, PENDING", minePending ? `present, ${minePending.status}` : "missing", minePending?.status === "PENDING");

  const stillAvailable = (await call(borrower, "GET", "/api/assets")).json.find((a) => a.assetId === ASSET);
  check("C-08", "A request does not reserve the asset (BR-10)", "available=true", `available=${stillAvailable?.available}`, stillAvailable?.available === true);

  const other = await login("borrower.other", bp);
  const foreign = await call(other, "GET", `/api/requests/${requestId}`);
  check("C-09", "Another borrower reads this request by ID (BR-04 ownership)", "404 NOT_FOUND", code(foreign), foreign.status === 404);

  const roleDenied = await call(borrower, "POST", `/api/requests/${requestId}/checkout`, { assetId: ASSET, dueAt: new Date(Date.now() + 3 * 864e5).toISOString() });
  check("C-10", "Borrower calls the custodian checkout API (FR-03 role)", "403 FORBIDDEN", code(roleDenied), roleDenied.status === 403);

  const outsider = await login("custodian.other", cp);
  const outsiderQueue = await call(outsider, "GET", "/api/requests/pending");
  check("C-11", "Unassigned custodian queue excludes the request (BR-05)", "request absent", outsiderQueue.json.some((r) => r.id === requestId) ? "present" : "absent", outsiderQueue.status === 200 && !outsiderQueue.json.some((r) => r.id === requestId));
  const outsiderCheckout = await call(outsider, "POST", `/api/requests/${requestId}/checkout`, { assetId: ASSET, dueAt: new Date(Date.now() + 3 * 864e5).toISOString() });
  check("C-12", "Unassigned custodian checks the request out (BR-05)", "404 NOT_FOUND, no loan", code(outsiderCheckout), outsiderCheckout.status === 404);

  const custodian = await login("custodian.demo", cp);
  const queue = await call(custodian, "GET", "/api/requests/pending");
  check("C-13", "Assigned custodian sees the request in the queue (FR-08)", "request present", queue.json.some((r) => r.id === requestId) ? "present" : "absent", queue.json.some((r) => r.id === requestId));

  const pastDue = await call(custodian, "POST", `/api/requests/${requestId}/checkout`, { assetId: ASSET, dueAt: new Date(Date.now() - 864e5).toISOString() });
  check("C-14", "Checkout with a past due date (FR-09 validation)", "400 VALIDATION_ERROR", code(pastDue), pastDue.status === 400);

  const dueAt = new Date(Date.now() + 3 * 864e5).toISOString();
  const checkout = await call(custodian, "POST", `/api/requests/${requestId}/checkout`, { assetId: ASSET, dueAt });
  check("C-15", "Assigned custodian checks out the asset (FR-09, FR-10)", "201 loan ACTIVE", `${checkout.status} ${checkout.json?.status ?? (checkout.json?.returnedAt === null ? "ACTIVE" : JSON.stringify(checkout.json?.error))}`, checkout.status === 201);
  const loanId = checkout.json?.id;

  const again = await call(custodian, "POST", `/api/requests/${requestId}/checkout`, { assetId: ASSET, dueAt });
  check("C-16", "Second checkout of the same request/asset (BR-01, BR-02)", "409, no second loan", code(again), again.status === 409);

  const after = (await call(borrower, "GET", "/api/assets")).json.find((a) => a.assetId === ASSET);
  check("C-17", "Asset becomes unavailable after checkout (BR-08)", "available=false", `available=${after?.available}`, after?.available === false);

  const unavailable = await call(other, "POST", "/api/requests", { assetId: ASSET });
  check("C-18", "Another borrower requests the checked-out asset (BR-01)", "409 ASSET_UNAVAILABLE", code(unavailable), unavailable.status === 409 && unavailable.json?.error?.code === "ASSET_UNAVAILABLE");

  const loans = await call(borrower, "GET", "/api/loans/mine");
  const loan = loans.json.find((l) => l.id === loanId);
  check("C-19", "Borrower retrieves own active loan (FR-11)", "loan present, not returned", loan ? `present, returnedAt=${loan.returnedAt}` : "missing", !!loan && !loan.returnedAt);

  const foreignLoan = await call(other, "GET", `/api/loans/${loanId}`);
  check("C-20", "Another borrower reads this loan by ID (BR-04 ownership)", "404 NOT_FOUND", code(foreignLoan), foreignLoan.status === 404);

  writeFileSync(STATE, JSON.stringify({ requestId, loanId, dueAt }, null, 2));
}

async function readback() {
  const { requestId, loanId } = JSON.parse(readFileSync(STATE, "utf8"));
  const version = await call(null, "GET", "/api/version");
  console.log(`API version after restart: ${JSON.stringify(version.json)}\n`);
  const borrower = await login("borrower.demo", process.env.DEMO_BORROWER_PASSWORD);
  const loan = (await call(borrower, "GET", "/api/loans/mine")).json.find((l) => l.id === loanId);
  check("R-01", "After API restart: borrower still sees the active loan (NFR-04 persistence)", "loan present, not returned", loan ? `present, returnedAt=${loan.returnedAt}` : "missing", !!loan && !loan.returnedAt);
  const request = (await call(borrower, "GET", "/api/requests/mine")).json.find((r) => r.id === requestId);
  check("R-02", "After API restart: request status persisted", "CHECKED_OUT", request?.status ?? "missing", request?.status === "CHECKED_OUT");
  const asset = (await call(borrower, "GET", "/api/assets")).json.find((a) => a.assetId === ASSET);
  check("R-03", "After API restart: asset still unavailable", "available=false", `available=${asset?.available}`, asset?.available === false);
}

await (phase === "readback" ? readback() : journey());
const failed = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - failed} passed, ${failed} failed (${phase})`);
process.exitCode = failed ? 1 : 0;
