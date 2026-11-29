// FEAT-04 return STS TS-04R-11 (AC-04R-7): the return body carries no client-controlled fields.
import { describe, expect, it } from "vitest";
import { returnInput } from "../src/loan-return.js";

describe("returnInput (TS-04R-11)", () => {
  it("accepts an empty body or an empty object", () => {
    expect(() => returnInput(undefined)).not.toThrow();
    expect(() => returnInput({})).not.toThrow();
  });

  it.each([
    ["a client return time", { returnedAt: "2020-01-01T00:00:00.000Z" }],
    ["a client actor", { returnCustodianId: "00000000-0000-0000-0000-000000000000" }],
    ["an array", []],
    ["a string", "return"],
  ])("rejects %s with 400 VALIDATION_ERROR", (_label, body) => {
    expect(() => returnInput(body)).toThrowError(expect.objectContaining({ status: 400, code: "VALIDATION_ERROR" }));
  });
});
