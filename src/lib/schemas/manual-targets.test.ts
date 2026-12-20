import { expect, test } from "vitest";
import { StartPractice } from "./text-practice";

const lesson = { unitId: "a1-u09-food", scenarioId: "order-coffee" };
const conversation = { open: { level: "A1" } };

test("starts with zero to three optional German expressions alongside a lesson, grammar or open setup", () => {
  for (const context of [lesson, { ...lesson, grammarId: "A1-01" }, conversation]) {
    expect(StartPractice.safeParse(context).success).toBe(true);
    expect(StartPractice.parse({ ...context, manualTargets: [] }).manualTargets).toEqual([]);
    const manualTargets = ["  groß  ", "A\u0308pfel", "einen Kaffee bestellen"];
    expect(StartPractice.parse({ ...context, manualTargets }).manualTargets)
      .toEqual(["groß", "Äpfel", "einen Kaffee bestellen"]);
  }
});

test("rejects malformed, duplicate or excessive targets including an optional suggested expression", () => {
  for (const manualTargets of [[""], [" "], ["..."], ["ⅰ"], ["<script>"], ["ein\nTee"], ["a".repeat(101)],
    ["eins", "zwei", "drei", "vier", "fünf", "sechs"], ["Tee!", "tee"], ["Äpfel", "a\u0308pfel"], [{ label: "Tee" }]]) {
    expect(StartPractice.safeParse({ ...conversation, manualTargets }).success).toBe(false);
  }
  const selected = { ...lesson, focus: "Ich möchte" };
  expect(StartPractice.safeParse({ ...selected, manualTargets: ["ich möchte!"] }).success).toBe(false);
  expect(StartPractice.safeParse({ ...selected, manualTargets: ["Tee", "Kaffee", "Milch"] }).success).toBe(false);
  expect(StartPractice.safeParse({ ...selected, manualTargets: ["Tee", "Kaffee"] }).success).toBe(true);
});

test("accepts a follow-up key beside an open setup but keeps vocabulary out of the setup", () => {
  expect(StartPractice.safeParse({ ...conversation, followUpKey: "manual:tee", manualTargets: ["Tee"] }).success).toBe(true);
  expect(StartPractice.safeParse({ open: { ...conversation.open, manualTargets: ["Tee"] } }).success).toBe(false);
});

test("allows five targets from Words without raising the lesson limit", () => {
  const manualTargets = ["eins", "zwei", "drei", "vier", "fünf"];
  expect(StartPractice.parse({ ...conversation, manualTargets, partnerFirst: true }).manualTargets).toEqual(manualTargets);
  expect(StartPractice.safeParse({ ...lesson, manualTargets: manualTargets.slice(0, 4) }).success).toBe(false);
});
