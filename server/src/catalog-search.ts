import { Prisma } from "@prisma/client";
import { ApiError } from "./api-error.js";
import { activeLoanWhere, assetState } from "./availability.js";
import { prisma } from "./db.js";

/**
 * FEAT-02 catalog search and filter (FR-16; sprint-3-contracts §3). `GET /api/assets` takes optional
 * `q` (1–80 characters after trimming, case-insensitive substring of the Asset ID or name), `category`
 * (1–100 characters, exact, case-insensitive) and `available` (`true` | `false`, on the derived state).
 * Unknown, repeated or out-of-range parameters give 400 VALIDATION_ERROR with every invalid field.
 * The DTO and order are the unchanged catalog's, and retired assets are always excluded (OQ-04, BR-13).
 */
export type CatalogFilters = { q?: string; category?: string; available?: boolean };

const limits = { q: 80, category: 100 } as const;
const messages = {
  q: "Search text must be 1 to 80 characters",
  category: "Category must be 1 to 100 characters",
  available: "Availability must be true or false",
  repeated: "Give this parameter once",
  unknown: "Unknown parameter",
} as const;

export function catalogFilters(query: unknown): CatalogFilters {
  const params = (query && typeof query === "object" ? query : {}) as Record<string, unknown>;
  const fields: Record<string, string> = {};
  const filters: CatalogFilters = {};
  for (const [key, value] of Object.entries(params)) {
    if (key !== "q" && key !== "category" && key !== "available") { fields[key] = messages.unknown; continue; }
    if (typeof value !== "string") { fields[key] = messages.repeated; continue; }
    if (key === "available") {
      if (value === "true" || value === "false") filters.available = value === "true";
      else fields.available = messages.available;
      continue;
    }
    const text = value.trim();
    if (!text || value.length > limits[key]) fields[key] = messages[key];
    else filters[key] = text;
  }
  if (Object.keys(fields).length > 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "Check the search and filter parameters", fields);
  }
  return filters;
}

/** LIKE wildcards in user text are literal characters, not patterns. */
const literal = (text: string) => text.replace(/[\\%_]/g, character => `\\${character}`);

export async function listCatalog(filters: CatalogFilters = {}) {
  const where: Prisma.AssetWhereInput = { retiredAt: null };
  if (filters.q !== undefined) {
    const contains = literal(filters.q);
    where.OR = [
      { assetId: { contains, mode: "insensitive" } },
      { name: { contains, mode: "insensitive" } },
    ];
  }
  if (filters.category !== undefined) where.category = { equals: filters.category, mode: "insensitive" };
  const rows = await prisma.asset.findMany({
    where,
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
  return rows
    .map((row) => ({ row, state: assetState({ retiredAt: row.retiredAt, activeLoanCount: row._count.loans }) }))
    .filter(({ state }) => state !== "RETIRED")
    .filter(({ state }) => filters.available === undefined || (state === "AVAILABLE") === filters.available)
    .map(({ row, state }) => ({
      assetId: row.assetId,
      name: row.name,
      category: row.category,
      description: row.description,
      available: state === "AVAILABLE",
    }));
}
