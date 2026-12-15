import { expect, test } from "vitest";
import { buildSession, buildPrompt } from "../server/conversation/engine";
import { buildGuidedSession } from "../server/conversation/open";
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
  expect(ready).toHaveLength(72);
  expect(ready.flatMap(topic => topic.practice?.scenarios ?? [])).toHaveLength(144);
  for (const { id, level, practice } of ready) {
    if (!practice) throw new Error(id);
    expect(practice.scenarios.length).toBeGreaterThanOrEqual(2);
    expect(new Set(practice.scenarios).size).toBe(practice.scenarios.length);
    for (const scenarioId of practice.scenarios) {
      if (practice.situations) {
        const input = { unitId: "open-" + level.toLowerCase(), scenarioId, grammarId: id };
        const base = { ...curriculum, now: new Date(), id: "open-test" };
        const spec = buildGuidedSession(base, input)!;
        expect(spec.lesson.level).toBe(level);
        expect(spec.open?.topic).toBe(practice.situations[practice.scenarios.indexOf(scenarioId)]);
        expect(buildPrompt(spec)).toContain(practice.rule);
        expect(buildGuidedSession(base, { ...input, grammarId: "A1-01" })).toBeNull();
        expect(buildGuidedSession(base, { ...input, grammarId: undefined })?.grammarId).toBeUndefined();
        continue;
      }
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
