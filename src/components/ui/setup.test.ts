import { expect, it } from "vitest";
import { initialSetup, setupKey, setupSchema } from "./setup";

it("keeps remembered scenarios separate across users and contexts", () => {
  expect(setupKey("one", "two:three")).not.toBe(setupKey("one:two", "three"));
  expect(setupKey("one", "cafe")).not.toBe(setupKey("two", "cafe"));
  expect(setupKey("one", "cafe")).not.toBe(setupKey("one", "train"));
});

it("validates up to five distinct German expressions", () => {
  const valid = (...manualTargets: string[]) => setupSchema.safeParse({ ...initialSetup, manualTargets }).success;
  expect(valid("Tee", "Öl", "groß", "gross", "die Milch")).toBe(true);
  expect(valid("Tee", "Öl", "groß", "gross", "die Milch", "Zug")).toBe(false);
  expect(valid("Öl", "o\u0308l!")).toBe(false);
});
