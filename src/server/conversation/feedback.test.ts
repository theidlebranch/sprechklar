import { expect, test, vi } from "vitest";
import { Feedback, type FeedbackAction } from "../../lib/schemas/feedback";
import { applyFeedback, mergeFeedback, recheck } from "./feedback";
import type { Generate } from "./engine";

const first = { turnIndex: 2, said: "ein Park", better: "einen Park", explanation: "Use the accusative." };
const other = { turnIndex: 0, said: "unter die Brücke", better: "unter der Brücke", explanation: "Use the dative." };
const report = {
  mistakes: [first, other], strength: other,
  focus: { ...first, said: "Gibt es hier ein Park?" },
  grammar: [
    { id: "A1-07", outcome: "corrected" as const, turnIndex: 2, said: first.said },
    { id: "A1-18", outcome: "independent" as const, turnIndex: 0, said: "vor der Schule" },
  ],
};
const initial = Feedback.parse({});
const target = { turnIndex: 2, revision: 1 };
const suggestion = { ...first, explanation: "Masculine nouns need einen here." };
const dismissed = { turnIndex: 2, said: first.said, better: first.better };

test.each(["dispute", "edit"] as const)("a %s clears all evidence and review data for only the affected turn", action => {
  const prior = { ...initial, accepted: [first], dismissed: [dismissed], checked: 2, suggestion };
  const input: FeedbackAction = action === "edit" ? { action, ...target, text: "Wo ist der Park?" } : { action, ...target };
  const result = applyFeedback(report, prior, input);
  expect(result.feedback).toEqual({ ...initial, edited: action === "edit" ? [2] : [] });
  expect(result.analysis).toEqual({
    mistakes: [other], strength: other, focus: null, grammar: [report.grammar[1]],
  });
  expect(JSON.stringify(result)).not.toContain("ein Park");
  if (action === "edit") expect(mergeFeedback(report, result.feedback)).toEqual(result.analysis);
});

test("dismissing a correction preserves unrelated evidence, including other changes in the same quote", () => {
  const second = { ...first, better: "ein Garten" };
  const { analysis, feedback } = applyFeedback(
    { ...report, mistakes: [first, second, other] }, { ...initial, accepted: [first] },
    { action: "dismiss", revision: 0, ...dismissed },
  );
  expect(analysis).toEqual({
    ...report, mistakes: [second, other], grammar: [report.grammar[1]], focus: null,
  });
  expect(feedback).toEqual({ ...initial, dismissed: [dismissed] });
  const retry = mergeFeedback({ ...report, mistakes: [{ ...first, said: "Hier ein Park?" }, other] }, feedback);
  expect(retry).toMatchObject({ mistakes: [other], grammar: [report.grammar[1]], focus: null });
});

test("only accepting a saved suggestion publishes it, even after retrying the analysis", () => {
  const previous = { ...initial, dismissed: [dismissed] };
  const pending = { ...previous, suggestion, checked: 2 };
  const analysis = mergeFeedback(report, pending);
  expect(analysis.mistakes).toEqual([other]);
  expect(applyFeedback(analysis, pending, { ...target, action: "reject" })).toEqual({ analysis, feedback: previous });
  expect(() => applyFeedback(analysis, pending, { ...target, turnIndex: 0, action: "accept" })).toThrow("changed");
  const result = applyFeedback(analysis, pending, { ...target, action: "accept" });
  expect(result.analysis?.mistakes).toEqual([other, suggestion]);
  expect(result.feedback).toEqual({ ...initial, accepted: [suggestion] });
  expect(mergeFeedback(report, result.feedback).mistakes).toEqual([suggestion, other]);
  expect(() => applyFeedback(result.analysis, result.feedback, { ...target, action: "accept" })).toThrow("changed");
});

test("a reviewed correction can stand alone if the original analysis failed", () => {
  const previous = { ...initial, edited: [2], checked: 2, suggestion };
  const result = applyFeedback(null, previous, { ...target, action: "accept" });
  expect(result.analysis).toEqual({ mistakes: [suggestion], focus: null, strength: null });
  expect(mergeFeedback(report, result.feedback).mistakes).toEqual([suggestion, other]);
});

const rows = [
  { index: 0, speaker: "learner" as const, text: "Privat." },
  { index: 1, speaker: "partner" as const, text: "Was suchen Sie?" },
  { index: 2, speaker: "learner" as const, text: "Gibt es hier ein Park?" },
  { index: 3, speaker: "partner" as const, text: "Nachher." },
];
const request = { ...target, ...dismissed, action: "recheck" as const };

test("a targeted recheck includes fixed skills, learner text, cue and phrase, without anchoring to the old correction", async () => {
  const generate = vi.fn<Generate>().mockResolvedValue(JSON.stringify({ correction: null }));
  expect(await recheck(rows, "A1", request, generate)).toBeNull();
  expect(generate).toHaveBeenCalledOnce();
  const content = generate.mock.calls[0]![0][1]!.content;
  expect(JSON.parse(content)).toEqual({
    skills: expect.arrayContaining([expect.objectContaining({ id: "present" })]),
    level: "A1", partner: rows[1]!.text, learner: { turnIndex: 2, said: rows[2]!.text }, phrase: first.said,
  });
});

test("a malformed reply gets one retry, and only the verified correction is returned", async () => {
  const generate = vi.fn<Generate>().mockResolvedValueOnce("invalid").mockResolvedValue(JSON.stringify({ correction: suggestion }));
  expect(await recheck(rows, "A1", request, generate)).toEqual(suggestion);
  expect(generate).toHaveBeenCalledTimes(2);
});

test.each([null, "{}", ...[
  { ...first, memory: "invented" }, { ...first, turnIndex: 0 }, { ...first, said: "ein Zoo" },
  { ...first, said: "Gibt es" }, { ...first, better: first.said },
].map(correction => JSON.stringify({ correction }))])("unusable recheck output is bounded and fails explicitly (%s)", async raw => {
  const generate = vi.fn<Generate>().mockResolvedValue(raw);
  await expect(recheck(rows, "A1", request, generate)).rejects.toMatchObject({ status: 502, code: "RECHECK_FAILED" });
  expect(generate).toHaveBeenCalledTimes(2);
});

test("missing and misattributed evidence never reaches the model and provider errors stay private", async () => {
  const generate = vi.fn<Generate>().mockRejectedValue(new Error("provider details"));
  const disputed = rows.map(row => ({ ...row, disputed: row.index === request.turnIndex }));
  await expect(recheck(disputed, "A1", request, generate)).rejects.toMatchObject({ status: 409 });
  await expect(recheck(rows, "A1", { ...request, turnIndex: 1 }, generate)).rejects.toMatchObject({ status: 409 });
  await expect(recheck(rows, "A1", { ...request, said: "not here" }, generate)).rejects.toMatchObject({ status: 409 });
  expect(generate).not.toHaveBeenCalled();
  await expect(recheck(rows, "A1", request, generate)).rejects.toMatchObject({ code: "RECHECK_FAILED" });
  expect(generate).toHaveBeenCalledOnce();
});
