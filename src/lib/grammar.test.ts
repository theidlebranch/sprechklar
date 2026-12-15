import { expect, test } from "vitest";
import { buildSession, buildPrompt } from "../server/conversation/engine";
import { practicePlan } from "../server/conversation/goals";
import { readCurriculum } from "../server/curriculum";
import { grammarTopic, grammarTopics } from "./grammar";

test("the grammar catalogue covers every checklist ID in order", () => {
  const expected = Object.entries({ A1: 21, A2: 24, B1: 27 }).flatMap(([level, count]) =>
    Array.from({ length: count }, (_, i) => level + "-" + String(i + 1).padStart(2, "0")));
  expect(grammarTopics.map(topic => topic.id)).toEqual(expected);
  expect(grammarTopics.filter(t => t.sourceNote).map(t => t.id)).toEqual([
    "A2-09", "A2-11", "A2-12", "B1-16", "B1-21", "B1-27",
  ]);
  expect(grammarTopic(undefined)).toBeUndefined();
  expect(grammarTopic("A1-99")).toBeUndefined();
  expect(grammarTopic("B1-27")?.german).toBe("n-Deklination");
});

test("every reviewed point starts in a compatible situation with the original level limits", async () => {
  const curriculum = await readCurriculum();
  const ready = grammarTopics.filter(topic => topic.practice);
  expect(ready.map(topic => topic.id)).toEqual(["A1-01", "A1-02", "A1-03", "A1-04", "A1-05", "A1-06", "A1-07", "A1-08", "A1-09", "A1-10", "A1-11", "A1-12", "A1-13", "A1-14", "A1-15", "A1-16", "A1-17", "A1-18"]);
  for (const { id, level, practice } of ready) {
    if (!practice) throw new Error(id);
    expect(new Set(practice.scenarios).size).toBe(practice.scenarios.length);
    for (const scenarioId of practice.scenarios) {
      const matches = curriculum.units.filter(unit => unit.scenarios.some(item => item.id === scenarioId));
      expect(matches.map(unit => unit.level), scenarioId).toEqual([level]);
      const unit = matches[0]!;
      const spec = buildSession({ ...curriculum, grammarId: id, unitId: unit.id, scenarioId,
        now: new Date(), id: "grammar-test", plan: { ...practicePlan(scenarioId, 1), previous: [] } });
      expect(spec?.limits).toEqual(unit.limits);
      expect(spec?.lesson.exclusions).toEqual(unit.notYet);
      expect(buildPrompt(spec!)).toContain(practice.rule);
    }
  }
});
