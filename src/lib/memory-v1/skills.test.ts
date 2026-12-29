import { expect, test } from "vitest";
import { grammarTopics } from "../grammar";
import { groups, SkillId, skills } from "./skills";

// Each position is a checklist row, starting at 01. Spaces separate alternate
// skills for broad topics such as A2-23.
const checklist = {
  A1: [
    "present", "v2", "questions", "negation", "gender plural", "gender", "accusative",
    "dative", "name-genitive", "pronouns", "possessives", "modals", "separable", "imperative",
    "perfekt preterite", "polite", "time", "place preposition-case", "coordination",
    "basic-adjectives numbers", "word-building",
  ],
  A2: [
    "reason-clauses", "dass-clauses", "conditional-purpose", "connectors", "indirect-questions",
    "relative-clauses", "perfekt", "past-modals", "preterite", "reflexive", "verb-prepositions",
    "da-wo", "twoway", "position-verbs", "double-objects", "possessives", "pronouns",
    "name-genitive", "comparison", "adjectives", "polite-subjunctive", "passive",
    "time place preposition-case", "time-adverbs",
  ],
  B1: [
    "als-wenn", "time-clauses", "subordinate-clauses", "paired-connectors", "je-desto",
    "indirect-questions", "zu-infinitive", "infinitive-clauses", "brauchen-zu",
    "preterite past-modals", "past-perfect", "future", "passive", "unreal-present", "unreal-past",
    "relative-clauses", "verb-prepositions", "genitive", "genitive-prepositions", "adjectives",
    "participle-adjectives", "lassen", "indefinite-pronouns", "pronoun-order", "degree-particles",
    "word-building", "n-declension",
  ],
};

test("the approved topic mapping covers every curriculum ID with no extra topics", () => {
  const expected = Object.entries(checklist).flatMap(([level, rows]) =>
    rows.map((row, i) => ({ id: level + "-" + String(i + 1).padStart(2, "0"), ids: row.split(" ").sort() })));
  const ids = expected.map(t => t.id);
  expect(ids).toEqual(grammarTopics.map(t => t.id).sort());
  expect([...new Set(skills.flatMap(s => s.topicIds))].sort()).toEqual(ids);
  for (const { id, ids } of expected) {
    const matches = skills.filter(s => s.topicIds.some(topic => topic === id));
    expect(matches.map(s => s.id).sort(), id).toEqual(ids);
  }
});

test("IDs are unique and the catalogue accepts only exact IDs", () => {
  expect(new Set(skills.map(s => s.id)).size).toBe(62);
  expect(skills).toHaveLength(62);
  for (const skill of skills) expect(SkillId.parse(skill.id)).toBe(skill.id);
  for (const invalid of ["Dative basics", "A1-08", "unknown", 1, ""]) {
    expect(SkillId.safeParse(invalid).success).toBe(false);
  }
});

test("each skill has the lowest mapped level, a group, a display name and search words", () => {
  expect(new Set(skills.map(s => s.group))).toEqual(new Set(groups));
  for (const skill of skills) {
    expect(new Set(skill.topicIds).size).toBe(skill.topicIds.length);
    const levels = grammarTopics.filter(t => skill.topicIds.some(id => t.id === id)).map(t => t.level);
    expect(skill.level).toBe(levels.sort()[0]);
    expect(skill.title.trim()).not.toBe("");
    expect(skill.search).toMatch(/^German \S/);
  }
});
