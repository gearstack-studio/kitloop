import { Prisma } from "@prisma/client";
import { ApiError } from "./api-error.js";
import { activeLoanWhere, assetState } from "./availability.js";
import { custodianLoanDetails, loanDto } from "./checkout.js";
import { prisma } from "./db.js";

/**
 * FEAT-04 return (FR-12), contract docs/sprints/sprint-2/FEAT-04-return.md. The body carries nothing: the return time and
 * the acting custodian are always server assigned (AC-04R-7), so any key, array or scalar is rejected.
 */
export function returnInput(body: unknown): void {
  if (body === undefined || body === null) return;
  if (typeof body !== "object" || Array.isArray(body) || Object.keys(body).length > 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "A return takes no fields; send an empty body");
  }
}

const notFound = () => new ApiError(404, "NOT_FOUND", "Record not found");
const alreadyReturned = () =>
  new ApiError(409, "LOAN_ALREADY_RETURNED", "This loan was already returned. Refresh the active loans.");

/**
 * Close one active loan (BR-07) inside the custodian's inventory scope (BR-05), following SDS 5.5 (contract r2 section 2):
 * resolve the asset, lock the Asset row then the Loan row (the same order as checkout), re-check authority and
 * `returnedAt` under the locks, take the application clock, write both return fields once, and recompute the asset
 * state (BR-08). Availability is derived, so the loan update is the only write. A concurrent or repeated return waits on
 * the locks, sees `returnedAt` set, and gets 409 without touching the first return. Any failure rolls back (NFR-06).
 */
export async function returnLoan(custodianId: string, loanId: string, now = () => new Date()) {
  const scope = { id: loanId, asset: { custodianAssets: { some: { custodianId } } } } satisfies Prisma.LoanWhereInput;
  return prisma.$transaction(async tx => {
    // 1. Only chooses which asset row to lock; it is not the authorization decision.
    const candidate = await tx.loan.findFirst({ where: scope, select: { assetId: true } });
    if (!candidate) throw notFound();
    // 2-3. Lock order: Asset, then Loan.
    await tx.$queryRaw`SELECT "assetId" FROM "Asset" WHERE "assetId" = ${candidate.assetId} FOR UPDATE`;
    await tx.$queryRaw`SELECT "id" FROM "Loan" WHERE "id" = ${loanId}::uuid FOR UPDATE`;
    // 4-5. Fresh reads under the locks: current authority, then the loan's return state.
    const locked = await tx.loan.findFirst({ where: scope, select: { returnedAt: true } });
    if (!locked) throw notFound();
    if (locked.returnedAt !== null) throw alreadyReturned();
    // 6-7. One application clock (the same injectable clock as checkout), taken after the locks and re-checks.
    const updated = await tx.loan.updateMany({
      where: { id: loanId, returnedAt: null },
      data: { returnedAt: now(), returnCustodianId: custodianId },
    });
    if (updated.count !== 1) throw alreadyReturned();
    // 8. Recomputed asset state for the response (SDS L97).
    const asset = await tx.asset.findUniqueOrThrow({ where: { assetId: candidate.assetId }, select: {
      retiredAt: true, _count: { select: { loans: { where: activeLoanWhere } } } } });
    const loan = await tx.loan.findUniqueOrThrow({ where: { id: loanId }, include: custodianLoanDetails });
    return { ...loanDto(loan), assetState: assetState({ retiredAt: asset.retiredAt, activeLoanCount: asset._count.loans }) };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}
