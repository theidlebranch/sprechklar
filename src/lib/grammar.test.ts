import { expect, test } from "vitest";
import { loadCurriculum } from "../server/curriculum";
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

test("only the three reviewed topics offer practice in matching scenarios", async () => {
  const units = await loadCurriculum();
  const mappings = grammarTopics.flatMap(({ id, level, practice }) => {
    if (!practice) return [];
    for (const scenario of practice.scenarios) {
      const matches = units.filter(unit => unit.scenarios.some(item => item.id === scenario));
      expect(matches.map(unit => unit.level), scenario).toEqual([level]);
    }
    return [[id, practice.scenarios]];
  });
  expect(mappings).toEqual([
    ["A1-07", ["moving", "guide"]],
    ["A1-12", ["music", "studio"]],
    ["A1-13", ["station", "call"]],
  ]);
});
