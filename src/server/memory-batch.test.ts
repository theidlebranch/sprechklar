import { expect, test, vi } from "vitest";
import type { Transaction } from "./db/client";
import { patterns, profiles } from "./db/schema";
import { publishMemory } from "./memory";

vi.mock("varlock/env", () => ({ ENV: {} }));

test("publishes known patterns in one insert and respects forgotten patterns", async () => {
  const values = vi.fn(() => ({ onConflictDoNothing: vi.fn() }));
  const tx = {
    select: () => ({ from: (table: unknown) => ({ where: () => {
      if (table === profiles) return { for: () => [] };
      if (table === patterns) return ["A", "B", "C"].map(title => ({ title, id: title }));
      return [{ patternId: "B", forgottenBefore: "2026-02-01" }];
    } }) }),
    delete: () => ({ where: vi.fn() }),
    insert: () => ({ values }),
    transaction: (work: (inner: Transaction) => Promise<void>) => work(tx),
  } as unknown as Transaction;
  const items = ["A", "B", "C"].map(pattern => ({
    pattern, category: "Grammar", said: "ein Apfel", turnIndex: 0,
    outcome: "independent" as const, correctionKey: null,
  }));
  expect(await publishMemory(tx, "learner", "session", "2026-01-01", items)).toBe(0);
  expect(values).toHaveBeenCalledTimes(1);
  expect(values.mock.calls[0]).toMatchObject([[{ patternId: "A" }, { patternId: "C" }]]);
});
