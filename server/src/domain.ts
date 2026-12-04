import { RequestStatus, Role } from "@prisma/client";
import { Router } from "express";
import { ApiError } from "./api-error.js";
import { activeLoanWhere, assetState } from "./availability.js";
import { requireAuth, requireCsrf, requireRole } from "./auth.js";
import { prisma } from "./db.js";
import { createBorrowRequest, readBorrowingQuota, requestAssetId, requestDetails } from "./borrow-requests.js";
import { borrowerLoanDetails, borrowerLoanDto, checkoutInput, checkoutRequest, custodianLoanDetails, loanDto } from "./checkout.js";
import { borrowingQuota, requestLifecycleWrites } from "./config.js";
import { cancelInput, cancelRequest, declineInput, declineRequest } from "./request-lifecycle.js";
import { returnInput, returnLoan } from "./loan-return.js";
import { assetInput, createAsset } from "./asset-create.js";
import { assetEditInput, editAsset, inventoryAssets, inventorySummary, retireAsset, retireInput } from "./asset-maintenance.js";

export const domainRouter = Router();
domainRouter.use(requireAuth);
domainRouter.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});

function requiredText(value: unknown, field: string, max = 200): string {
  if (typeof value !== "string" || !value.trim() || value.length > max) {
    throw new ApiError(400, "VALIDATION_ERROR", `Valid ${field} is required`, { [field]: "Required text is invalid" });
  }
  return value.trim();
}

const notFound = () => new ApiError(404, "NOT_FOUND", "Record not found");
function recordId(value: unknown): string {
  if (typeof value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    throw notFound();
  }
  return value;
}

domainRouter.get("/assets", async (_request, response) => {
  const rows = await prisma.asset.findMany({
    where: { retiredAt: null },
    select: {
      assetId: true,
      name: true,
      category: true,
      description: true,
      retiredAt: true,
      _count: { select: { loans: { where: activeLoanWhere } } },
    },
    orderBy: [{ name: "asc" }, { assetId: "asc" }],
  });
  // Public catalog DTO: an explicit allowlist, never the database row (FEAT-02 contract section 5.1).
  const catalog = rows
    .map((row) => ({ row, state: assetState({ retiredAt: row.retiredAt, activeLoanCount: row._count.loans }) }))
    .filter(({ state }) => state !== "RETIRED")
    .map(({ row, state }) => ({
      assetId: row.assetId,
      name: row.name,
      category: row.category,
      description: row.description,
      available: state === "AVAILABLE",
    }));
  response.set("Cache-Control", "no-store");
  response.json(catalog);
});

// FEAT-07 asset creation (FR-14, BR-03, BR-05, NFR-03): custodian-only, CSRF-protected; every invalid field reported.
domainRouter.post("/assets", requireRole(Role.CUSTODIAN), requireCsrf, async (request, response) => {
  response.status(201).json(await createAsset(request.principal!.id, assetInput(request.body)));
});

// FEAT-07 edit (FR-15, BR-05, NFR-03): custodian-only, CSRF-protected, scoped; every invalid field reported.
domainRouter.patch("/assets/:assetId", requireRole(Role.CUSTODIAN), requireCsrf, async (request, response) => {
  const assetId = requiredText(request.params.assetId, "assetId", 80);
  response.json(await editAsset(request.principal!.id, assetId, assetEditInput(request.body)));
});

// FEAT-07 retire (FR-15, BR-13, BR-05): custodian-only, CSRF-protected, scoped; no body fields.
domainRouter.post("/assets/:assetId/retire", requireRole(Role.CUSTODIAN), requireCsrf, async (request, response) => {
  const assetId = requiredText(request.params.assetId, "assetId", 80);
  retireInput(request.body);
  response.json(await retireAsset(request.principal!.id, assetId));
});

// Contract §4 (FR-17 list; used by the FR-15 inventory panel): the caller's assigned assets, retired included.
domainRouter.get("/inventory/assets", requireRole(Role.CUSTODIAN), async (request, response) => {
  if (Object.keys(request.query).length > 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "Query parameters are not supported", { query: "Remove all query parameters" });
  }
  response.set("Cache-Control", "no-store");
  response.json(await inventoryAssets(request.principal!.id));
});

// Contract §4 FR-17 (FEAT-06): counts for the caller's assigned assets, classified as in /inventory/assets.
domainRouter.get("/inventory/summary", requireRole(Role.CUSTODIAN), async (request, response) => {
  if (Object.keys(request.query).length > 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "Query parameters are not supported", { query: "Remove all query parameters" });
  }
  response.set("Cache-Control", "no-store");
  response.json(await inventorySummary(request.principal!.id));
});

domainRouter.post("/requests", requireRole(Role.BORROWER), requireCsrf, async (request, response) => {
  const assetId = requestAssetId(request.body);
  const borrowRequest = await createBorrowRequest(request.principal!.id, assetId);
  response.status(201).json(borrowRequest);
});

domainRouter.get("/requests/mine", requireRole(Role.BORROWER), async (request, response) => {
  response.json(await prisma.borrowRequest.findMany({
    where: { borrowerId: request.principal!.id },
    include: requestDetails,
    orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
  }));
});

domainRouter.get("/borrowing-quota", requireRole(Role.BORROWER), async (request, response) => {
  if (!borrowingQuota(process.env)) {
    throw new ApiError(404, "BORROWING_QUOTA_DISABLED", "Borrowing quota is disabled");
  }
  if (Object.keys(request.query).length > 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "Query parameters are not supported", {
      query: "Remove all query parameters",
    });
  }
  response.json(await readBorrowingQuota(request.principal!.id));
});

domainRouter.get("/requests/pending", requireRole(Role.CUSTODIAN), async (request, response) => {
  response.json(await prisma.borrowRequest.findMany({
    where: {
      status: RequestStatus.PENDING,
      asset: { custodianAssets: { some: { custodianId: request.principal!.id } } },
    },
    include: { ...requestDetails, borrower: { select: { id: true, username: true } } },
    orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
  }));
});

domainRouter.get("/requests/:id", async (request, response) => {
  const principal = request.principal!;
  const record = await prisma.borrowRequest.findFirst({
    where: {
      id: recordId(request.params.id),
      ...(principal.role === Role.BORROWER
        ? { borrowerId: principal.id }
        : { asset: { custodianAssets: { some: { custodianId: principal.id } } } }),
    },
  });
  if (!record) throw notFound();
  response.json(record);
});

domainRouter.post("/requests/:id/checkout", requireRole(Role.CUSTODIAN), requireCsrf, async (request, response) => {
  const id = recordId(request.params.id);
  const input = checkoutInput(request.body);
  response.status(201).json(await checkoutRequest(request.principal!.id, id, input));
});

// UAT-E01 (#61): lifecycle actions. Each maps to one terminal status; clients never send a status.
// PR #72 P1: in phase 1 (lifecycle writes disabled) the routes behave as on 8b6e5a9, where they did not exist.
function requireLifecycleWrites() {
  if (!requestLifecycleWrites(process.env)) {
    throw new ApiError(404, "LIFECYCLE_ACTIONS_DISABLED", "Request lifecycle actions are not enabled on this deployment");
  }
}

domainRouter.post("/requests/:id/cancel", requireRole(Role.BORROWER), requireCsrf, async (request, response) => {
  requireLifecycleWrites();
  const id = recordId(request.params.id);
  cancelInput(request.body);
  response.json(await cancelRequest(request.principal!.id, id));
});

domainRouter.post("/requests/:id/decline", requireRole(Role.CUSTODIAN), requireCsrf, async (request, response) => {
  requireLifecycleWrites();
  const id = recordId(request.params.id);
  const reason = declineInput(request.body);
  response.json(await declineRequest(request.principal!.id, id, reason));
});

// FR-13: each loan read takes one clock reading after its query, so every loan in one response uses the same `now`.
domainRouter.get("/loans/mine", requireRole(Role.BORROWER), async (request, response) => {
  const loans = await prisma.loan.findMany({
    where: { borrowerId: request.principal!.id },
    include: borrowerLoanDetails,
    orderBy: { checkedOutAt: "desc" },
  });
  const now = new Date();
  response.json(loans.map(loan => borrowerLoanDto(loan, now)));
});

domainRouter.get("/loans/active", requireRole(Role.CUSTODIAN), async (request, response) => {
  const loans = await prisma.loan.findMany({
    where: {
      returnedAt: null,
      asset: { custodianAssets: { some: { custodianId: request.principal!.id } } },
    },
    include: custodianLoanDetails,
    orderBy: { checkedOutAt: "desc" },
  });
  const now = new Date();
  response.json(loans.map(loan => loanDto(loan, now)));
});

// FEAT-04 return (FR-12, BR-05, BR-07): custodian-only, CSRF-protected, scoped to the custodian's assets; no body fields.
domainRouter.post("/loans/:id/return", requireRole(Role.CUSTODIAN), requireCsrf, async (request, response) => {
  const id = recordId(request.params.id);
  returnInput(request.body);
  response.json(await returnLoan(request.principal!.id, id));
});

domainRouter.get("/loans/:id", async (request, response) => {
  const principal = request.principal!;
  const id = recordId(request.params.id);
  // Each role reads its own allowlist (UAT-E03 final privacy audit): borrowers never receive person names.
  // FEAT-05 (contract §4): the borrower response is the explicit borrowerLoanDto allowlist.
  if (principal.role === Role.BORROWER) {
    const own = await prisma.loan.findFirst({ include: borrowerLoanDetails, where: { id, borrowerId: principal.id } });
    if (!own) throw notFound();
    response.json(borrowerLoanDto(own));
    return;
  }
  const record = await prisma.loan.findFirst({ include: custodianLoanDetails,
    where: { id, asset: { custodianAssets: { some: { custodianId: principal.id } } } } });
  if (!record) throw notFound();
  response.json(loanDto(record));
});
