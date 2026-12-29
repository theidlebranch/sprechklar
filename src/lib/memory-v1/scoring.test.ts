import { expect, test } from "vitest";
import { buildMemory, observationKey, summarise, type Observation } from "./scoring";
import type { SkillId } from "./skills";

// Oldest conversation first. Each character represents one learner turn.
function history(sessions: string[], skillId: SkillId = "present"): Observation[] {
  return sessions.flatMap((session, index) => [...session].map((symbol, turn) => ({
    skillId, sessionId: String(index), turn, date: new Date(index).toISOString(),
    quote: symbol === "-" ? "Ich fahren!" : "Ich fahre.",
    outcome: symbol === "-" ? "mistake" as const : symbol === "?" ? "prompted" as const : "correct" as const,
    correction: symbol === "-" ? "Ich fahre!" : undefined,
  })));
}

test.each([
  { sessions: [], status: "new" },
  { sessions: ["--", "-"], status: "new" },
  { sessions: ["--", "-+"], status: "work" },
  { sessions: ["++", "--"], status: "getting" },
  { sessions: ["++", "++"], status: "getting" },
  { sessions: ["++", "+", "+"], status: "strong" },
  { sessions: ["++", "++", "+-"], status: "getting" },
  { sessions: ["+++", "++", "+-"], status: "strong" },
])("classifies $sessions as $status", ({ sessions, status }) => {
  expect(summarise(history(sessions)).status).toBe(status);
});

test("assisted evidence appears in the ring without counting attempts or conversations", () => {
  const rows = history(["?", "??"]);
  expect(summarise(rows)).toMatchObject({
    attempts: 0, correct: 0, sessions: 0, status: "new", ring: rows, trend: null,
  });
  expect(summarise(history(["++", "++", "?"]))).toMatchObject({ sessions: 2, status: "getting" });
});

test("caps the ring and score separately, keeping all proof newest first", () => {
  const rows = history(["--+++?"]);
  const summary = summarise(rows);
  expect(summary).toMatchObject({ attempts: 3, correct: 3, sessions: 1, status: "new" });
  expect(summary.ring).toEqual(rows.slice(-3));
  expect(summary.evidence).toEqual(rows.toReversed());
});

test("uses the last ten scored attempts, independently of more recent prompted uses", () => {
  const rows = history(["--", "+++", "+++", "+++", "+", "??"]);
  const summary = summarise(rows.toReversed());
  expect(summary).toMatchObject({ attempts: 10, correct: 10, sessions: 4, trend: null });
  expect(summary.ring).toEqual(rows.slice(-10));
  expect(summary.evidence).toEqual(rows.toReversed());
});

test("deduplicates within a turn and skill, preserving the last original wording", () => {
  const base = { ...history(["+"])[0]!, quote: "SÜẞ, 2!" };
  const last = { ...base, quote: "su\u0308ß 2", outcome: "prompted" as const };
  expect(summarise([base, last])).toMatchObject({ attempts: 0, evidence: [last], ring: [last] });
  for (const change of [
    { quote: "süss 2" }, { quote: "suß 2" }, { quote: "süß 3" }, { turn: 1 }, { sessionId: "other" },
    { skillId: "questions" as const },
  ]) expect(observationKey({ ...base, ...change })).not.toBe(observationKey(base));
});

test.each([
  { sessions: ["---", "--+", "+++"], trend: null },
  { sessions: ["---", "--+", "+--", "-"], trend: "up" },
  { sessions: ["++-", "---", "---", "-"], trend: "down" },
  { sessions: ["---", "--+", "---", "-"], trend: null },
])("compares two full groups of five for $sessions", ({ sessions, trend }) => {
  expect(summarise(history(sessions)).trend).toBe(trend);
});

test("keeps skills separate and selects up to three work topics by errors then recency", () => {
  const { rows, focus } = buildMemory([
    ...history(["---", "--"], "questions"),
    ...history(["--", "--"], "dative"),
    ...history(["-", "-", "--"], "preposition-case"),
    ...history(["--", "-+"], "negation"),
    ...history(["++", "+", "+"], "modals"),
    ...history(["?"], "pronouns"),
  ]);
  expect(rows).toHaveLength(6);
  expect(focus.map(row => row.skill.id)).toEqual(["questions", "preposition-case", "dative"]);
  expect(buildMemory(history(["++", "--"])).focus).toEqual([]);
  expect(buildMemory([])).toEqual({ rows: [], focus: [] });
});
