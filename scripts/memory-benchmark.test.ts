import { expect, test } from "vitest";
import { compare, gradeTransfer, latency, pairConversations, summarize } from "./memory-benchmark";

const date = "2026-01-02T09:00:00Z";
const sample = { sessionId: "first", date, turn: 0, quote: "Ich fahre", skillId: "present", outcome: "correct" } as const;

test("joins by all verbatim learner quotes and turn numbers, resolves by exclusion and deduplicates", () => {
  const text = `first | ${date} | 2 turns
learner: Ich fahre heute.
partner: Morgen?

second | ${date} | 2 turns
learner: Ich fahre
morgen.
partner: Gut!

third | ${date} | 1 turns
partner: Ich fahre`;
  const result = pairConversations(text, { observations: [sample, sample,
    {...sample, sessionId: "other", quote: "Ich fahre\nmorgen."}] });
  expect(result.counts).toEqual({ blocks: 3, labelled: 2, unlabelled: 1, initialAmbiguities: 1, raw: 3, unique: 2 });
  expect(result.cases[0]?.labels[0]?.sessionId).toBe("first");
  expect(() => pairConversations(text, {observations: [sample]})).toThrow(/ambiguous/);
});

test("pairs evidence once, bins disagreements separately and distinguishes unlabelled mistakes", () => {
  const success = { skillId: "present", outcome: "correct", quote: "Ich fahre!", turnIndex: 0 } as const;
  const mistake = { ...success, outcome: "mistake", correction: "Ich fahre", correctionKey: "key" } as const;
  const result = summarize([compare([sample, { ...sample, turn: 2 }, { ...sample, turn: 4 }, { ...sample, turn: 6 }],
    [success, {...success, turnIndex: 2, skillId: "v2"}, {...mistake, turnIndex: 4}, {...mistake, turnIndex: 8}], false)]);
  expect(result).toMatchObject({matches: 1, wrongSkill: 1, wrongOutcome: 1, missed: 1, extra: 1, falseMistakes: 1});
  expect(result.byOutcome.mistake).toMatchObject({extra: 1, predicted: 2});
});

test("reports contained phrases separately, respecting word boundaries", () => {
  const success = { skillId: "present", outcome: "correct", quote: "Ich fahre morgen", turnIndex: 0 } as const;
  expect(summarize([compare([sample], [success], false)]).matches).toBe(0);
  expect(summarize([compare([sample], [success], true)]).matches).toBe(1);
  expect(summarize([compare([sample], [{...success, quote: "Ich fahren"}], true)]).matches).toBe(0);
});

test("times completed reports using nearest ranks, including small samples and no results", () => {
  expect(latency([])).toBeNull();
  expect(latency([90])).toEqual({ median: 90, p95: 90, max: 90 });
  expect(latency(Array.from({ length: 20 }, (_, i) => 20 - i))).toEqual({ median: 10, p95: 19, max: 20 });
});

test("a reference mistake needs an equal replacement for separate correction agreement", () => {
  const fix = { skillId: "present", outcome: "mistake", quote: "Ich fahrst", turnIndex: 0,
    correction: "Ich fahre", correctionKey: "key" } as const;
  const label = { ...sample, outcome: "mistake", quote: fix.quote, correction: "ich fahre!" } as const;
  expect(summarize([compare([label], [fix], false)])).toMatchObject({ matches: 1, sameCorrection: 1 });
  expect(summarize([compare([label], [{ ...fix, correction: "Wir fahren" }], false)]))
    .toMatchObject({ matches: 1, sameCorrection: 0 });
});

test("transfer grading checks the actual repaired sentence, including unpaired edits", () => {
  const turns = [{speaker: "learner", text: "Sie kennt mir."}, {speaker: "learner", text: "Guten Tag!"}];
  const labels = [{...sample, quote: turns[0]!.text, skillId: "accusative" as const, outcome: "mistake" as const,
    correction: "Sie kennt mich."}, {...sample, quote: turns[1]!.text, turn: 1}];
  const fix = { skillId: "pronouns", outcome: "mistake", quote: "mir", turnIndex: 0,
    correction: "mich", correctionKey: "key" } as const;
  expect(gradeTransfer(turns, labels, [fix], [{turnIndex: 1}])).toMatchObject({
    targets: 1, exactRepairs: 1, exactRepairsWithSkill: 0, cleanTurnsFlagged: 1, additionalFixes: 1,
  });
  expect(gradeTransfer(turns, labels, [{ ...fix, correction: "dich" }], []).exactRepairs).toBe(0);
  expect(() => gradeTransfer(turns, [], [], [])).toThrow(/one full-turn/);
});
