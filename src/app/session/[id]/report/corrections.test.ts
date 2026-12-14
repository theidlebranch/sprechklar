import { expect, test } from "vitest";
import type { Turn } from "../../../../lib/schemas/session";
import { markedParts, transcriptCorrections } from "./corrections";

const text = "Ich möchtet Tee.\nEin Tasse bitte.";
const correction = { said: "Ich möchtet Tee.", better: "Ich möchte Tee." };
const turns: Turn[] = [
  { sessionId: "test", index: 0, speaker: "learner", text },
  { sessionId: "test", index: 1, speaker: "partner", text: "Gern.", check: {
    longestSentence: 1, unknownWords: [], passed: true, regenerations: 0,
    goalCorrections: [{ ...correction, goal: 0 }],
  } },
];

test("uses live suggestions before analysis and merges them with grounded report feedback", () => {
  expect(transcriptCorrections(turns, []).get(0)).toMatchObject([correction]);
  const first = { turnIndex: 0, ...correction, explanation: "Use möchte with ich." };
  const second = { turnIndex: 0, said: "Ein Tasse", better: "Eine Tasse" };
  const notes = transcriptCorrections(turns, [second, first, first, { ...first, said: "Never sent" }, { ...first, turnIndex: 1 }]);
  expect(notes.get(0)).toEqual([first, second]);
  expect(notes.has(1)).toBe(false);
  expect(markedParts(text, notes.get(0)!).map(part => part.text).join("")).toBe(text);
});

test("overlapping evidence preserves the original message exactly once", () => {
  const parts = markedParts(text, [correction, { said: "möchtet Tee.\nEin", better: "möchte Tee. Eine" }]);
  expect(parts.map(part => part.text).join("")).toBe(text);
});
