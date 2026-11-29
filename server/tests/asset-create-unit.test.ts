// FEAT-07 asset creation input rules (FR-14, NFR-03). STS TS-14-10 in docs/sprints/sprint-3/FEAT-07-asset-create.md.
import { describe, expect, it } from "vitest";
import { ApiError } from "../src/api-error.js";
import { assetInput } from "../src/asset-create.js";

const valid = { assetId: "KL-CAM-003", name: "Camera", category: "Camera", description: "Mirrorless camera" };
function fieldsOf(body: unknown): Record<string, string> | undefined {
  try { assetInput(body); } catch (error) {
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).code).toBe("VALIDATION_ERROR");
    return (error as ApiError).fields ?? {};
  }
  throw new Error("expected a validation error");
}

describe("TS-14-10 assetInput()", () => {
  it("accepts a valid body and trims every value", () => {
    expect(assetInput({ assetId: " KL-CAM-003 ", name: " Camera", category: "Camera ", description: " Mirrorless camera " })).toEqual(valid);
  });

  it("checks lengths after trimming (r1.1): a 200-character name with surrounding spaces is valid", () => {
    expect(assetInput({ ...valid, name: `  ${"n".repeat(200)}  ` }).name).toBe("n".repeat(200));
  });

  it.each(["KL-CAM-003", "ABC", "A1-B2-C3", "A".repeat(40)])("accepts the Asset ID %s", assetId => {
    expect(assetInput({ ...valid, assetId }).assetId).toBe(assetId);
  });

  it.each(["kl-cam-003", "KL CAM", "KL_CAM", "KL--CAM", "-KL", "KL-", "AB", "A".repeat(41), "KL/CAM", ""])("rejects the Asset ID %j", assetId => {
    expect(fieldsOf({ ...valid, assetId })).toHaveProperty("assetId", "Use 3–40 capital letters, digits and single hyphens, for example KL-CAM-003");
  });

  it("reports every invalid field at once with its message", () => {
    expect(fieldsOf({ assetId: 1, name: "", category: "c".repeat(101), description: "   " })).toEqual({
      assetId: "Use 3–40 capital letters, digits and single hyphens, for example KL-CAM-003",
      name: "Enter a name (up to 200 characters)",
      category: "Enter a category (up to 100 characters)",
      description: "Enter a description (up to 1000 characters)",
    });
  });

  it("reports an own \"__proto__\" key from parsed JSON as unknown (review F-01 on #118)", () => {
    const fields = fieldsOf(JSON.parse(`{"assetId":"KL-CAM-003","name":"Camera","category":"Camera","description":"Mirrorless camera","__proto__":{"x":1}}`));
    expect(Object.keys(fields ?? {})).toEqual(["__proto__"]);
    expect(Object.prototype.hasOwnProperty.call(fields, "__proto__")).toBe(true);
  });

  it("reports an unknown key and a missing key", () => {
    const { description: _omit, ...rest } = valid;
    expect(fieldsOf({ ...rest, retiredAt: null })).toEqual({
      description: "Enter a description (up to 1000 characters)",
      retiredAt: "Not an asset field",
    });
  });

  it.each([[[valid]], [undefined], [null], ["KL-CAM-003"]])("rejects a non-object body %j without field messages", body => {
    expect(fieldsOf(body)).toEqual({});
  });
});
