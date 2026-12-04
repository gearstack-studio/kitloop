import { Prisma, RequestCloseReason, RequestStatus, type Loan } from "@prisma/client";
import { ApiError } from "./api-error.js";
import { activeLoanWhere, isBorrowable, isOverdue } from "./availability.js";
import { loanMaxDays, requestLifecycleWrites } from "./config.js";
import { prisma } from "./db.js";

const DAY_MS = 86_400_000;
const invalidDueDate = () => new ApiError(400, "VALIDATION_ERROR", "Provide a due date later than checkout time", {
  dueAt: "A valid future timestamp with timezone is required",
});

/**
 * BR-11: the due date must be later than the actual checkout instant. UAT-E02 (#62): when a maximum loan duration is
 * configured (LOAN_MAX_DAYS, see config.ts; SRS OQ-01), it must also be no later than checkout + maxDays x 24 hours
 * (inclusive). The bound is measured from checkedOutAt, the instant taken inside the checkout transaction, never from
 * when the form was opened or from the client's clock.
 */
export function validateDueDate(dueAt: Date, checkedOutAt: Date, maxDays: number | null = null) {
  if (!Number.isFinite(dueAt.getTime()) || dueAt <= checkedOutAt) throw invalidDueDate();
  if (maxDays !== null && dueAt.getTime() > checkedOutAt.getTime() + maxDays * DAY_MS) {
    throw new ApiError(400, "VALIDATION_ERROR", `Choose a due date within ${maxDays} days of checkout`, {
      dueAt: `The due date must be no later than ${maxDays} days (${maxDays * 24} hours) after checkout`,
    });
  }
}

export function checkoutInput(body: unknown): { assetId: string; dueAt: Date } {
  if (!body || typeof body !== "object" || Array.isArray(body) ||
    Object.keys(body).some(key => !["assetId", "dueAt"].includes(key)) ||
    !("assetId" in body) || typeof body.assetId !== "string" || !body.assetId.trim() || body.assetId.length > 80) {
    throw new ApiError(400, "VALIDATION_ERROR", "Provide assetId and dueAt only", { assetId: "Select the request's equipment" });
  }
  if (!("dueAt" in body) || typeof body.dueAt !== "string") throw invalidDueDate();
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(body.dueAt);
  const dueAt = new Date(body.dueAt);
  if (!match || !Number.isFinite(dueAt.getTime())) throw invalidDueDate();
  const [, year, month, day, hour, minute, second] = match;
  const calendarDay = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (calendarDay.toISOString().slice(0, 10) !== `${year}-${month}-${day}` ||
    Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59) throw invalidDueDate();
  return { assetId: body.assetId.trim(), dueAt };
}

// PostgreSQL aborts the losing Serializable transaction. Prisma reports this as P2034 for its own queries,
// but as P2010 with the SQLSTATE in meta.code when the raw SELECT ... FOR UPDATE fails
// (40001 serialization_failure, 40P01 deadlock_detected). P2002 is a unique-constraint race.
// The aborted transaction is rolled back, so the loser leaves no loan and no status change.
export function isCheckoutConflict(error: unknown) {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (error.code === "P2002" || error.code === "P2034") return true;
  const sqlState = (error.meta as { code?: unknown } | undefined)?.code;
  return error.code === "P2010" && (sqlState === "40001" || sqlState === "40P01");
}

/** FR-13 (sprint-3-contracts §1): `overdue` is derived from the loan and one clock reading per response, never stored. */
export function loanDto<T extends Loan>(loan: T, now: Date = new Date()) {
  return { ...loan, status: loan.returnedAt === null ? "ACTIVE" as const : "RETURNED" as const, overdue: isOverdue(loan, now) };
}

type BorrowerLoanRow = Pick<Loan, "id" | "requestId" | "assetId" | "borrowerId" | "checkoutCustodianId" | "checkedOutAt"
  | "dueAt" | "returnedAt" | "returnCustodianId"> & { asset: { assetId: string; name: string } };

/**
 * FEAT-05 (FR-11, BR-04, contract §4): the borrower loan DTO, built from an explicit allowlist instead of the column
 * spread, so a future Loan column or a joined person relation can never reach borrowers unnoticed. Custodian identity is
 * only the opaque checkoutCustodianId / returnCustodianId (accepted UAT-E03 field list); never a name or username.
 */
export function borrowerLoanDto(loan: BorrowerLoanRow, now: Date = new Date()) {
  return {
    id: loan.id, requestId: loan.requestId, assetId: loan.assetId, borrowerId: loan.borrowerId,
    checkoutCustodianId: loan.checkoutCustodianId, checkedOutAt: loan.checkedOutAt, dueAt: loan.dueAt,
    returnedAt: loan.returnedAt, returnCustodianId: loan.returnCustodianId,
    status: loan.returnedAt === null ? "ACTIVE" as const : "RETURNED" as const,
    // FR-13 (FEAT-05 r2 key set): the only key added to the §4 allowlist; a boolean, never a person or a time.
    overdue: isOverdue(loan, now),
    asset: { assetId: loan.asset.assetId, name: loan.asset.name },
  };
}

/**
 * UAT-E03 (#63): readable names for loan views, explicit allowlists per role (least privilege). Every existing FEAT-04
 * ID field stays; Prisma loads each relation with one batched query per list, so there is no per-loan query.
 * - Borrower (FR-11: own loans with checkout, due and return information): the equipment name only. No requirement
 *   grants borrowers custodian identity, and a username is also a login identifier.
 * - Custodian (FR-08 requester identity, FR-12 return support, scoped by BR-05): equipment name plus { id, username }
 *   of the borrower and checkout custodian; never credentials, roles or sessions.
 */
const loanAssetName = { asset: { select: { assetId: true, name: true } } } satisfies Prisma.LoanInclude;
export const borrowerLoanDetails = loanAssetName;
export const custodianLoanDetails = {
  ...loanAssetName,
  borrower: { select: { id: true, username: true } },
  checkoutCustodian: { select: { id: true, username: true } },
  // FEAT-04 return (FR-12): who closed the loan; null while the loan is active. Custodian-only, like the names above.
  returnCustodian: { select: { id: true, username: true } },
} satisfies Prisma.LoanInclude;

export async function checkoutRequest(custodianId: string, requestId: string, input: { assetId: string; dueAt: Date }, now = () => new Date()) {
  try {
    const loan = await prisma.$transaction(async tx => {
      const scope = { id: requestId, asset: { custodianAssets: { some: { custodianId } } } };
      // Resolve only authorized requests before locking. Never trust the supplied
      // Asset ID to choose a lock, borrower, or request to fulfill.
      const candidate = await tx.borrowRequest.findFirst({ where: scope, select: { assetId: true } });
      if (!candidate) throw new ApiError(404, "NOT_FOUND", "Record not found");
      await tx.$queryRaw`SELECT "assetId" FROM "Asset" WHERE "assetId" = ${candidate.assetId} FOR UPDATE`;
      await tx.$queryRaw`SELECT "id" FROM "BorrowRequest" WHERE "id" = ${requestId}::uuid FOR UPDATE`;
      const record = await tx.borrowRequest.findFirst({ where: scope, include: { asset: true } });
      if (!record) throw new ApiError(404, "NOT_FOUND", "Record not found");
      if (record.assetId !== input.assetId) {
        throw new ApiError(409, "REQUEST_MISMATCH", "Selected equipment does not match this request");
      }
      if (record.status !== RequestStatus.PENDING) {
        throw new ApiError(409, "REQUEST_NOT_PENDING", record.status === RequestStatus.CHECKED_OUT
          ? "This request has already been checked out"
          : "This request is closed and cannot be checked out. Refresh the pending requests.");
      }
      const activeLoanCount = await tx.loan.count({ where: { assetId: record.assetId, ...activeLoanWhere } });
      if (!isBorrowable({ retiredAt: record.asset.retiredAt, activeLoanCount })) {
        throw new ApiError(409, "ASSET_UNAVAILABLE", "Equipment is unavailable. Refresh the pending requests.");
      }
      const checkedOutAt = now();
      validateDueDate(input.dueAt, checkedOutAt, loanMaxDays(process.env));
      const updated = await tx.borrowRequest.updateMany({
        where: { id: requestId, status: RequestStatus.PENDING }, data: { status: RequestStatus.CHECKED_OUT },
      });
      if (updated.count !== 1) throw new ApiError(409, "REQUEST_NOT_PENDING", "Request is no longer pending");
      const loan = await tx.loan.create({ data: {
        requestId, assetId: record.assetId, borrowerId: record.borrowerId,
        checkoutCustodianId: custodianId, checkedOutAt, dueAt: input.dueAt,
      } });
      // UAT-E01 (#61): competing requests for the now-loaned asset can never be fulfilled, so close them in
      // the same transaction (history kept, reason recorded). Any failure rolls back the checkout too.
      // Phase 1 (lifecycle writes disabled) keeps the pre-lifecycle behaviour so 8b6e5a9 stays a safe rollback target;
      // requests left PENDING then are closed later by the reviewed reconciliation (reconcile-competing-requests.ts).
      if (requestLifecycleWrites(process.env)) {
        await tx.borrowRequest.updateMany({
          where: { assetId: record.assetId, status: RequestStatus.PENDING, id: { not: requestId } },
          data: {
            status: RequestStatus.DECLINED, closeReason: RequestCloseReason.ASSET_CHECKED_OUT_TO_ANOTHER_BORROWER,
            closedAt: checkedOutAt, closedById: custodianId,
          },
        });
      }
      return loan;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return loanDto(loan);
  } catch (error) {
    if (isCheckoutConflict(error)) {
      // FR-15 (#125, PR #132 review F-04): a checkout that queued on the asset lock while the asset was retired loses
      // with 40001. The aborted transaction wrote nothing; re-read the committed state so the caller gets the contracted
      // BR-13 answer (ASSET_UNAVAILABLE) instead of a generic conflict. The read is scoped like the checkout itself.
      const current = await prisma.borrowRequest.findFirst({
        where: { id: requestId, asset: { custodianAssets: { some: { custodianId } } } },
        select: { asset: { select: { retiredAt: true } } },
      });
      if (current?.asset.retiredAt) {
        throw new ApiError(409, "ASSET_UNAVAILABLE", "Equipment is unavailable. Refresh the pending requests.");
      }
      throw new ApiError(409, "CHECKOUT_CONFLICT", "Another checkout changed this equipment. Refresh before trying again.");
    }
    throw error;
  }
}
