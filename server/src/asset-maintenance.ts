import { Prisma, RequestCloseReason, RequestStatus } from "@prisma/client";
import { ApiError } from "./api-error.js";
import { assetFieldRules } from "./asset-create.js";
import { activeLoanWhere, assetState } from "./availability.js";
import { prisma } from "./db.js";

/**
 * FEAT-07 edit and retire (FR-15, BR-13, BR-05), contract docs/sprints/sprint-3/sprint-3-contracts.md §2, and the
 * custodian inventory list of §4 (`GET /api/inventory/assets`), which the FR-15 UI uses to show the caller's assets.
 */
export type AssetEdit = Partial<Record<"name" | "category" | "description", string>>;
const editable = ["name", "category", "description"] as const;
const notFound = () => new ApiError(404, "NOT_FOUND", "Record not found");
const invalid = (fields?: Record<string, string>) =>
  new ApiError(400, "VALIDATION_ERROR", "Check the highlighted asset fields", fields);

/**
 * Edit input, aligned with FR-14 r1.1 (NFR-03): only the supplied editable fields are changed; each one is trimmed
 * before its length check; every invalid field, the Asset ID and any unknown key are reported at once.
 */
export function assetEditInput(body: unknown): AssetEdit {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw invalid();
  const record = body as Record<string, unknown>;
  // Null-prototype accumulator, as FR-14 (#118 F-01): an own "__proto__" key is reported, never assigned as a prototype.
  const fields: Record<string, string> = Object.create(null);
  const report = (key: string, message: string) => Object.defineProperty(fields, key, { value: message, enumerable: true });
  const edit: AssetEdit = {};
  for (const key of Object.keys(record)) {
    if (key === "assetId") { report(key, "The Asset ID cannot be changed"); continue; }
    if (!(editable as readonly string[]).includes(key)) { report(key, "Not an asset field"); continue; }
    const rule = assetFieldRules[key as (typeof editable)[number]];
    const value = typeof record[key] === "string" ? (record[key] as string).trim() : null;
    if (value === null || value.length < rule.min || value.length > rule.max) report(key, rule.message);
    else edit[key as (typeof editable)[number]] = value;
  }
  if (Object.keys(fields).length > 0) throw invalid(fields);
  if (Object.keys(edit).length === 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "Provide at least one of name, category or description");
  }
  return edit;
}

/** A retire takes no fields: the server assigns the time and the actor (contract §2). */
export function retireInput(body: unknown): void {
  if (body === undefined || body === null) return;
  if (typeof body !== "object" || Array.isArray(body) || Object.keys(body).length > 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "Retiring takes no fields; send an empty body");
  }
}

type AssetRow = { assetId: string; name: string; category: string; description: string; retiredAt: Date | null; _count: { loans: number } };
const assetSelect = {
  assetId: true, name: true, category: true, description: true, retiredAt: true,
  _count: { select: { loans: { where: activeLoanWhere } } },
} satisfies Prisma.AssetSelect;

/** The catalog-style DTO (FEAT-02 §5.1) plus `retired` (contract §2). */
function assetDto(row: AssetRow) {
  const state = assetState({ retiredAt: row.retiredAt, activeLoanCount: row._count.loans });
  return { assetId: row.assetId, name: row.name, category: row.category, description: row.description,
    available: state === "AVAILABLE", retired: state === "RETIRED" };
}

const inScope = (custodianId: string, assetId: string) =>
  ({ assetId, custodianAssets: { some: { custodianId } } }) satisfies Prisma.AssetWhereInput;

/** Edit catalog details of an assigned asset (BR-05: anything outside the caller's scope is 404, like checkout). */
export async function editAsset(custodianId: string, assetId: string, edit: AssetEdit) {
  return prisma.$transaction(async tx => {
    const updated = await tx.asset.updateMany({ where: inScope(custodianId, assetId), data: edit });
    if (updated.count !== 1) throw notFound();
    return assetDto(await tx.asset.findUniqueOrThrow({ where: { assetId }, select: assetSelect }));
  });
}

const alreadyRetired = () => new ApiError(409, "ASSET_ALREADY_RETIRED", "This asset is already retired.");
const hasActiveLoan = () =>
  new ApiError(409, "ASSET_HAS_ACTIVE_LOAN", "This asset is on loan. Record the return before retiring it.");

/**
 * Retire an assigned asset (FR-15, BR-13), following contract §2 and SDS §5.6. Read Committed, like return: every
 * statement after the lock sees the latest committed state.
 *  1. scope check (else 404);  2. lock the Asset row FOR UPDATE: the same Asset-first order as checkout and return, so
 *  they serialize. A concurrent request submission (borrow-requests.ts) is covered in two ways (PR #132 review F-02):
 *   - its insert overlaps this lock: FOR UPDATE conflicts with the FOR KEY SHARE lock the insert takes through its
 *     foreign key, so the request either commits first (and is declined in step 7) or waits and then fails;
 *   - no lock overlaps (it read the asset, this retire committed, then it inserts): only its **Serializable** isolation
 *     protects BR-13. The FK FOR KEY SHARE on a row changed after its snapshot raises 40001 (Prisma P2034), the
 *     submission retries, re-reads the retired asset and answers 409 ASSET_UNAVAILABLE. At Read Committed this schedule
 *     would leave a PENDING request on a retired asset (reproduced by the reviewer with the level lowered);
 *  3. re-check scope under the lock;  4. already retired → 409;  5. an active loan → 409;  6. set retiredAt;
 *  7. decline every PENDING request for the asset with ASSET_RETIRED, closed by the actor.
 */
export async function retireAsset(custodianId: string, assetId: string, now = () => new Date()) {
  return prisma.$transaction(async tx => {
    if (!await tx.asset.findFirst({ where: inScope(custodianId, assetId), select: { assetId: true } })) throw notFound();
    await tx.$queryRaw`SELECT "assetId" FROM "Asset" WHERE "assetId" = ${assetId} FOR UPDATE`;
    const locked = await tx.asset.findFirst({ where: inScope(custodianId, assetId), select: assetSelect });
    if (!locked) throw notFound();
    if (locked.retiredAt !== null) throw alreadyRetired();
    if (locked._count.loans > 0) throw hasActiveLoan();
    const at = now();
    await tx.asset.update({ where: { assetId }, data: { retiredAt: at } });
    const declined = await tx.borrowRequest.updateMany({
      where: { assetId, status: RequestStatus.PENDING },
      data: { status: RequestStatus.DECLINED, closeReason: RequestCloseReason.ASSET_RETIRED, closedAt: at, closedById: custodianId },
    });
    return { ...assetDto({ ...locked, retiredAt: at }), declinedRequests: declined.count };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}

/** Contract §4: the caller's assigned assets, retired ones included, each classified once by assetState. */
export async function inventoryAssets(custodianId: string) {
  const rows = await prisma.asset.findMany({
    where: { custodianAssets: { some: { custodianId } } },
    select: { assetId: true, name: true, category: true, retiredAt: true, _count: { select: { loans: { where: activeLoanWhere } } } },
    orderBy: [{ name: "asc" }, { assetId: "asc" }],
  });
  return rows.map(row => ({ assetId: row.assetId, name: row.name, category: row.category,
    assetState: assetState({ retiredAt: row.retiredAt, activeLoanCount: row._count.loans }) }));
}

/**
 * FEAT-06 inventory summary (FR-17, BR-05; contract §4). Each of the caller's assigned assets is classified once, from the
 * same rows and the same assetState as GET /api/inventory/assets, so the counts always agree with that list (AC-17-1)
 * and total = available + checkedOut + retired by construction.
 */
export async function inventorySummary(custodianId: string) {
  const assets = await inventoryAssets(custodianId);
  const count = (state: string) => assets.filter(asset => asset.assetState === state).length;
  return { total: assets.length, available: count("AVAILABLE"), checkedOut: count("CHECKED_OUT"), retired: count("RETIRED") };
}
