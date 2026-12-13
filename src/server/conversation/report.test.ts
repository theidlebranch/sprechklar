import { expect, test } from "vitest";
import { parseAnalysis, reportMetrics } from "./report";

const turns = [
  { index: 0, speaker: "learner", rawTranscript: "Ich gehe. Ich heiße Susi.", text: null },
  { index: 1, speaker: "partner", rawTranscript: null, text: "Guten Tag!" },
] as const;

test("counts only learner text", () => {
  expect(reportMetrics([...turns])).toEqual({ version: 1, learnerTurns: 1, sentences: 2, distinctWords: 4 });
});

test("rejects malformed analysis and discards invented or misattributed evidence", () => {
  expect(parseAnalysis("invalid", [...turns])).toBeNull();
  const valid = { turnIndex: 0, said: "Ich gehe", explanation: "Use a destination here.", better: "Ich gehe nach Hause." };
  expect(parseAnalysis(JSON.stringify({
    mistakes: [valid, { ...valid, said: "Invented" }, { ...valid, turnIndex: 1, said: "Guten Tag!" }],
    strength: { ...valid, turnIndex: 1 }, focus: null,
  }), [...turns])).toEqual({ mistakes: [valid], strength: null, focus: null });
});

test("uses sent wording and punctuation for counts and every feedback quote", () => {
  const edited = [{ ...turns[0], rawTranscript: "guten tag ich reise anna", text: "Guten Tag! Ich heiße Anna. Und du?" }];
  expect(reportMetrics(edited)).toMatchObject({ learnerTurns: 1, sentences: 3, distinctWords: 7 });
  const sent = { turnIndex: 0, said: "Ich heiße Anna.", explanation: "Clear introduction." };
  const recognition = { ...sent, said: "ich reise anna" };
  expect(parseAnalysis(JSON.stringify({
    mistakes: [{ ...recognition, better: "Ich heiße Anna." }], strength: sent, focus: recognition,
  }), edited)).toEqual({ mistakes: [], strength: sent, focus: null });
});
