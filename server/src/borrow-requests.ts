import { Prisma, RequestStatus } from "@prisma/client";
import { ApiError } from "./api-error.js";
import { activeLoanWhere, isBorrowable } from "./availability.js";
import { prisma } from "./db.js";
import { borrowingQuota } from "./config.js";
import { setTimeout as delay } from "node:timers/promises";

const maxPendingRequests = 2;

function countPendingRequests(db: Prisma.TransactionClient, borrowerId: string) {
  return db.borrowRequest.count({ where: { borrowerId, status: RequestStatus.PENDING } });
}

export async function readBorrowingQuota(borrowerId: string) {
  const pendingRequests = await countPendingRequests(prisma, borrowerId);
  const remainingRequestCapacity = Math.max(0, maxPendingRequests - pendingRequests);
  return {
    pendingRequests,
    maxPendingRequests,
    remainingRequestCapacity,
    canSubmitRequest: remainingRequestCapacity > 0,
  };
}

export function requestAssetId(body: unknown): string {
  if (!body || typeof body !== "object" || Array.isArray(body) ||
    Object.keys(body).some(key => key !== "assetId") || !("assetId" in body) ||
    typeof body.assetId !== "string" || !body.assetId.trim() || body.assetId.length > 80) {
    throw new ApiError(400, "VALIDATION_ERROR", "Provide a valid assetId only", {
      assetId: "Select equipment; identity and status are assigned by the server",
    });
  }
  return body.assetId.trim();
}

export async function createBorrowRequest(borrowerId: string, assetId: string) {
  const quotaEnabled = borrowingQuota(process.env);
  // Retry serialization conflicts: different borrowers may both submit pending
  // requests. A conflict must not accidentally turn a request into a reservation.
  // BR-13 / FR-15 (PR #132 review F-02): Serializable is REQUIRED here, not only for the quota. If an asset is retired
  // between this transaction's read of retiredAt and its insert, only the Serializable snapshot rule (the FK lock on a
  // row changed after the snapshot raises 40001) makes it retry and answer ASSET_UNAVAILABLE. Do not lower it.
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(async tx => {
        const asset = await tx.asset.findUnique({
          where: { assetId },
          select: { retiredAt: true, _count: { select: { loans: { where: activeLoanWhere } } } },
        });
        if (!asset) throw new ApiError(404, "NOT_FOUND", "Equipment not found");
        if (!isBorrowable({ retiredAt: asset.retiredAt, activeLoanCount: asset._count.loans })) {
          throw new ApiError(409, "ASSET_UNAVAILABLE", "This equipment is unavailable. Choose another item.");
        }
        const pending = await tx.borrowRequest.findFirst({
          where: { borrowerId, assetId, status: RequestStatus.PENDING }, select: { id: true },
        });
        if (pending) throw new ApiError(409, "DUPLICATE_REQUEST", "You already have a pending request for this equipment.");
        if (quotaEnabled && await countPendingRequests(tx, borrowerId) >= maxPendingRequests) {
          throw new ApiError(409, "BORROWING_QUOTA_EXCEEDED", "You already have two pending requests.");
        }
        return tx.borrowRequest.create({ data: { borrowerId, assetId, status: RequestStatus.PENDING } });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2034" && attempt < 2) {
          // Spread competing quota transactions out after PostgreSQL rolls them back.
          if (quotaEnabled) {
            const baseDelayMs = 20 * 2 ** attempt;
            await delay(baseDelayMs + Math.floor(Math.random() * baseDelayMs));
          }
          continue;
        }
        if (error.code === "P2002") {
          throw new ApiError(409, "DUPLICATE_REQUEST", "You already have a pending request for this equipment.");
        }
        if (error.code === "P2034") {
          throw new ApiError(409, "CONFLICT", "Equipment changed while submitting. Refresh and try again.");
        }
      }
      throw error;
    }
  }
}

export const requestDetails = {
  asset: { select: { assetId: true, name: true, category: true } },
} satisfies Prisma.BorrowRequestInclude;
