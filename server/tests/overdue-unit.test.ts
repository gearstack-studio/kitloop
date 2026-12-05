// FEAT-05 overdue (FR-13, BR-12). STS TS-13-01 in docs/sprints/sprint-3/sprint-3-contracts.md §1.
// Overdue is derived at read time from stored facts and an injected clock; it is never stored.
import { describe, expect, it } from "vitest";
import { isOverdue } from "../src/availability.js";

const dueAt = new Date("2026-12-05T09:00:00.000Z");
const at = (offsetMs: number) => new Date(dueAt.getTime() + offsetMs);

describe("isOverdue (BR-12: overdue only when now is later than dueAt)", () => {
  it("TS-13-01 AC-13-1 [RED]: an active loan 1 ms before dueAt is not overdue", () => {
    expect(isOverdue({ dueAt, returnedAt: null }, at(-1))).toBe(false);
  });

  it("TS-13-01 AC-13-1 [RED]: an active loan exactly at dueAt is not overdue (\"later than\")", () => {
    expect(isOverdue({ dueAt, returnedAt: null }, at(0))).toBe(false);
  });

  it("TS-13-01 AC-13-1 [RED]: an active loan 1 ms after dueAt is overdue", () => {
    expect(isOverdue({ dueAt, returnedAt: null }, at(1))).toBe(true);
  });

  it("TS-13-01 AC-13-2 [RED]: a returned loan is never currently overdue, even when returned late", () => {
    const returnedLate = { dueAt, returnedAt: at(3_600_000) };
    expect(isOverdue(returnedLate, at(7_200_000))).toBe(false);
    expect(isOverdue({ dueAt, returnedAt: at(-3_600_000) }, at(7_200_000))).toBe(false);
  });
});
