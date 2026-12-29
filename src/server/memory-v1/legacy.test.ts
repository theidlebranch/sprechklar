import { expect, test } from "vitest";
import { correctionKey } from "../conversation/correction-key";
import { classifyLegacy, legacyTargets } from "./legacy";
import { memoryTitle, grammarTopic } from "../../lib/grammar";

test("ambiguous legacy titles have multiple forget boundaries and cannot award credit", () => {
  const title = memoryTitle(grammarTopic("A2-23")!);
  const old = { title, category: "Grammar" };
  expect(legacyTargets(old).sort()).toEqual(["place", "preposition-case", "time"]);
  const example = { ...old, turnIndex: 0, evidence: "am Sonntag", outcome: "independent" as const, correctionKey: null };
  expect(classifyLegacy([example], [])).toEqual({ review: [title], mistakes: [], observations: [] });
});

test("conflicting skills and report-only mistakes remain unclassified", () => {
  const correction = { turnIndex: 0, said: "ein Tee", better: "einen Tee", explanation: "Use accusative." };
  const entry = { title: "Accusative articles", category: "Grammar", turnIndex: 0, evidence: correction.said,
    outcome: "mistake" as const, correctionKey: correctionKey(correction) };
  const result = classifyLegacy([entry, { ...entry, title: "Dative verbs" }], [correction, { ...correction, turnIndex: 1 }]);
  expect(result.mistakes.map(m => m.memory)).toEqual([null, null]);
  expect(result.review).toEqual(["accusative", "dative"]);
});
