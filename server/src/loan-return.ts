import { Prisma } from "@prisma/client";
import { ApiError } from "./api-error.js";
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

const alreadyReturned = () =>
  new ApiError(409, "LOAN_ALREADY_RETURNED", "This loan was already returned. Refresh the active loans.");

/**
 * Close one active loan (BR-07) inside the custodian's inventory scope (BR-05). Availability is derived from loan state
 * (availability.ts), so closing the loan is the only write and a non-retired asset becomes available on the next read
 * (BR-08). The loan row lock serializes concurrent returns: the loser waits, re-reads `returnedAt`, and gets 409 without
 * touching the first return time or actor. Any failure rolls the whole transaction back (NFR-06, AC-04R-8).
 */
export async function returnLoan(custodianId: string, loanId: string, now = () => new Date()) {
  const scope = { id: loanId, asset: { custodianAssets: { some: { custodianId } } } } satisfies Prisma.LoanWhereInput;
  return prisma.$transaction(async tx => {
    const candidate = await tx.loan.findFirst({ where: scope, select: { id: true } });
    if (!candidate) throw new ApiError(404, "NOT_FOUND", "Record not found");
    await tx.$queryRaw`SELECT "id" FROM "Loan" WHERE "id" = ${loanId}::uuid FOR UPDATE`;
    const locked = await tx.loan.findUniqueOrThrow({ where: { id: loanId }, select: { returnedAt: true } });
    if (locked.returnedAt !== null) throw alreadyReturned();
    const updated = await tx.loan.updateMany({
      where: { id: loanId, returnedAt: null },
      data: { returnedAt: now(), returnCustodianId: custodianId },
    });
    if (updated.count !== 1) throw alreadyReturned();
    return loanDto(await tx.loan.findUniqueOrThrow({ where: { id: loanId }, include: custodianLoanDetails }));
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
}
