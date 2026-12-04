import { Prisma } from "@prisma/client";
import { ApiError } from "./api-error.js";
import { prisma } from "./db.js";

/**
 * FEAT-07 asset creation (FR-14), contract docs/sprints/sprint-3/FEAT-07-asset-create.md section 3.2.
 * Asset IDs are capital letters and digits in hyphen-separated groups, so case-only duplicates cannot exist and the
 * primary key alone enforces uniqueness (NFR-05). Every invalid field is reported at once (NFR-03).
 */
export type AssetDraft = { assetId: string; name: string; category: string; description: string };

const ASSET_ID = /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/;
export const assetFieldRules: Record<keyof AssetDraft, { max: number; min: number; message: string; pattern?: RegExp }> = {
  assetId: { min: 3, max: 40, pattern: ASSET_ID, message: "Use 3–40 capital letters, digits and single hyphens, for example KL-CAM-003" },
  name: { min: 1, max: 200, message: "Enter a name (up to 200 characters)" },
  category: { min: 1, max: 100, message: "Enter a category (up to 100 characters)" },
  description: { min: 1, max: 1000, message: "Enter a description (up to 1000 characters)" },
};
const keys = Object.keys(assetFieldRules) as (keyof AssetDraft)[];
const invalid = (fields?: Record<string, string>) =>
  new ApiError(400, "VALIDATION_ERROR", "Check the highlighted asset fields", fields);

export function assetInput(body: unknown): AssetDraft {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw invalid();
  const record = body as Record<string, unknown>;
  // Null-prototype accumulator (review F-01 on #118): an own "__proto__" key from parsed JSON must become a reported
  // field, not a prototype assignment that leaves the object looking empty.
  const fields: Record<string, string> = Object.create(null);
  const draft = {} as AssetDraft;
  for (const key of keys) {
    const rule = assetFieldRules[key];
    const value = typeof record[key] === "string" ? (record[key] as string).trim() : null;
    if (value === null || value.length < rule.min || value.length > rule.max || (rule.pattern && !rule.pattern.test(value))) {
      fields[key] = rule.message;
    } else {
      draft[key] = value;
    }
  }
  for (const key of Object.keys(record)) {
    if (!(keys as string[]).includes(key)) Object.defineProperty(fields, key, { value: "Not an asset field", enumerable: true });
  }
  if (Object.keys(fields).length > 0) throw invalid(fields);
  return draft;
}

/** Creates the asset and the creator's CustodianAsset assignment in one write (BR-05; SDS 5.6, OQ-02 demo treatment). */
export async function createAsset(custodianId: string, draft: AssetDraft) {
  try {
    const asset = await prisma.asset.create({ data: { ...draft, custodianAssets: { create: { custodianId } } } });
    // Catalog DTO (FEAT-02 contract 5.1): a new asset has no loan and is not retired, so it is available.
    return { assetId: asset.assetId, name: asset.name, category: asset.category, description: asset.description, available: true };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ApiError(409, "ASSET_ID_TAKEN", "This Asset ID already exists", { assetId: "This Asset ID already exists" });
    }
    throw error;
  }
}
