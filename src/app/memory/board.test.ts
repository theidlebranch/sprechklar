import { expect, test } from "vitest";
import { buildMemory } from "../../lib/memory-v1/scoring";
import { groups, skills } from "../../lib/memory-v1/skills";
import { memoryBoard } from "./board";

test("the starting rings use the approved groups and include empty topics", () => {
  const { items } = memoryBoard({ rows: [], focus: [], words: [] });
  const starters = items.filter(item => item.starter);
  expect(groups.map(group => starters.filter(item => item.group === group).length)).toEqual([6, 6, 3, 3]);
  expect(starters.every(item => item.status === "new" && !item.ring.length)).toBe(true);
});

test("every catalogue skill can display its evidence with the original identity and search terms", () => {
  const uses = skills.map(({ id }) => ({
    id, skillId: id, date: "2026-03-01T10:00:00Z", sessionId: "example",
    turn: 2, correction: undefined, quote: "Ich fahre.", outcome: "prompted" as const,
  }));
  const { items } = memoryBoard({ ...buildMemory(uses), words: [] });
  expect(items).toHaveLength(skills.length);
  for (const item of items) {
    expect(item.ring[0]?.observationId).toBe(item.id);
    expect(item.evidence[0]?.observationId).toBe(item.id);
    expect(item.search).toBe(skills.find(skill => skill.id === item.id)?.search);
    expect(item.attempts).toBe(0);
  }
});

test("next follows the ring from the top before showing skipped examples once", () => {
  const uses = [1, 2, 3, 4].map(turn => ({
    id: String(turn), skillId: skills[0].id, date: "2026-03-01T10:00:00Z",
    sessionId: "example", turn, correction: undefined, quote: "Ich fahre.", outcome: "correct" as const,
  }));
  const { items: [item] } = memoryBoard({ ...buildMemory(uses), words: [] });
  expect(item?.ring.map(use => use.turn)).toEqual([2, 3, 4]);
  expect(item?.evidence.map(use => use.turn)).toEqual([2, 3, 4, 1]);
});
