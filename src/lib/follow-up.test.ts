import { expect, test } from "vitest";
import { loadCurriculum } from "../server/curriculum";
import { followUp, type Practice } from "./follow-up";

const units = await loadCurriculum();
const grammarId = "A1-07";
const focus = "Ich möchte";
const correction = { id: grammarId, outcome: "corrected" } as const;

function session(id: string, changes: Partial<Practice> = {}): Practice {
  return {
    id, day: "2026-02-02", unit: "a1-u15-city", scenario: "moving",
    title: "Moving to Giesing", hasReport: true, ...changes,
  };
}

test("a single conversation counts once and removed evidence stays out", () => {
  const first = session("first", {
    grammar: [correction, correction], evidence: [{ label: focus, kind: "echo" }],
  });
  const deleted = { ...first, id: "deleted", hasReport: false };
  expect(followUp([first, first, deleted], units)).toEqual({ next: undefined, sequences: [] });
});

test("activity without trusted turns neither recommends a focus nor displaces earlier evidence", () => {
  const earlier = session("earlier", { focus, unit: "a1-u09-food", scenario: "order-coffee" });
  const disputed = session("disputed", { grammarId: "A2-01", unit: "open-a2", level: "A2", hasTrustedTurns: false });
  const deleted = session("deleted", { unit: "open-b1", level: "B1", hasReport: false });
  expect(followUp([deleted, disputed], units)).toEqual({ next: undefined, sequences: [] });
  expect(followUp([deleted, disputed, earlier], units)).toEqual(followUp([earlier], units));
});

test("grammar precedes repeated phrase cues and dismissal preserves the linked reports", () => {
  const repeated = ["second", "first"].map(id => session(id, {
    grammar: [correction], evidence: [{ label: focus, kind: "echo" }],
  }));
  const { next } = followUp(repeated, units);
  expect(next?.grammarId).toBe(grammarId);
  expect(next?.choices.map(choice => choice.scenarioId)).toEqual(["guide", "moving"]);
  expect(next?.example).toBe("Es gibt einen Supermarkt.");
  expect(next?.entries.map(item => item.id)).toEqual(["second", "first"]);
  const dismissed = followUp(repeated, units, ["grammar:A1-07"]);
  expect(dismissed.next?.focus).toBe(focus);
  expect(dismissed.sequences).toHaveLength(2);
});

test("a chosen focus remains visible without evidence and takes priority", () => {
  const chosen = session("chosen", { focus, unit: "a1-u09-food", scenario: "order-coffee" });
  const repeated = ["second", "first"].map(id => session(id, { grammar: [correction] }));
  const result = followUp([chosen, ...repeated], units);
  expect(result.next?.focus).toBe(focus);
  expect(result.next?.entries[0]?.status).toBe("No example recorded");
});

test("two later independent examples retire the focus without erasing its history", () => {
  const first = session("first", { grammarId, grammar: [correction] });
  const success = (id: string) => session(id, { grammar: [{ id: grammarId, outcome: "independent" }] });
  expect(followUp([success("second"), first], units).next?.grammarId).toBe(grammarId);
  const completed = followUp([success("third"), success("second"), first], units);
  expect(completed.next).toBeUndefined();
  expect(completed.sequences[0]?.entries).toHaveLength(3);
});

test("two uncued conversations can suggest a different same-level situation", () => {
  const repeated = ["second", "first"].map(id => session(id, {
    unit: "a1-u09-food", scenario: "order-coffee", evidence: [{ label: focus, kind: "uncued" }],
  }));
  expect(followUp(repeated, units).next?.choices.map(c => c.scenarioId)).toEqual(["wrong-drink", "order-coffee"]);
  const newLevel = session("newest", { unit: "a2-u07-restaurant", scenario: "cafe-order" });
  expect(followUp([newLevel, ...repeated], units).next).toBeUndefined();
});

test("history outside the ten latest comparable sessions remains available for review", () => {
  const older = session("older", { grammarId, grammar: [correction] });
  const newer = Array.from({ length: 10 }, (_, index) => session(String(index)));
  const result = followUp([...newer, older], units);
  expect(result.next).toBeUndefined();
  expect(result.sequences[0]?.entries[0]?.id).toBe("older");
});

test("a chosen open topic continues in its other situation at the same level", () => {
  const prior = session("open", { unit: "open-a2", level: "A2", scenario: "a2-01-1", grammarId: "A2-01" });
  const result = followUp([prior], units);
  expect(result.next?.choices.map(c => c.scenarioId)).toEqual(["a2-01-2", "a2-01-1"]);
  expect(result.next?.example).toContain("weil");
});

test("manual recall links the original topic, prioritises a miss and retires after two independent uses", () => {
  function attempt(id: string, outcome: "independent" | "unused") {
    return session(id, {
      level: "A2", unit: "open-a2", scenario: "open-example",
      open: { level: "A2", role: "Waiter", topic: "Lunch" },
      recall: [{ label: "bestellen", id: "bestellen", outcome, evidence: [] }],
    });
  }
  const missed = attempt("first", "unused");
  const suggestion = followUp([missed, missed], units).next!;
  expect(suggestion.manualTarget).toBe("bestellen");
  expect(suggestion.key).not.toContain("bestellen");
  expect(suggestion.choices[0]?.open).toEqual(missed.open);
  expect(suggestion.entries).toHaveLength(1);
  expect(followUp([missed], units, [suggestion.key]).next).toBeUndefined();
  expect(followUp([attempt("third", "independent"), attempt("second", "independent"), missed], units).next).toBeUndefined();
});
