import { expect, test } from "vitest";
import { loadCurriculum } from "../server/curriculum";
import { essentials, usage } from "./essentials";
import { expressionEvidence, familiarity, opportunities } from "./guidance";

test("every essential has a matching example and an unambiguous scenario", async () => {
  const scenarios = (await loadCurriculum()).flatMap(unit => unit.scenarios);
  expect(new Set(opportunities.map(o => o[1]))).toEqual(new Set(essentials.map(e => e.label)));
  for (const [id, label, example] of opportunities) {
    expect(scenarios.filter(s => s.id === id)).toHaveLength(1);
    expect(usage([example]).expressions).toContain(label);
  }
});

test("only the immediately preceding cue counts and a later uncued use wins once", () => {
  const pair = [
    { index: 0, speaker: "partner" as const, text: "Ich möchte Tee. Guten Tag!" },
    { index: 1, speaker: "learner" as const, text: "ICH MÖCHTE Kaffee." },
  ];
  expect(expressionEvidence(pair, [])).toEqual([{ label: "Ich möchte", kind: "echo" }]);
  const evidence = expressionEvidence([...pair,
    { index: 2, speaker: "partner", text: "Und sonst?" },
    { index: 3, speaker: "learner", text: "Ich möchte Kuchen." },
  ], []);
  expect(evidence).toEqual([{ label: "Ich möchte", kind: "uncued" }]);
  expect(familiarity(["2026-01-02", "2026-01-01"].map(day => ({ day, evidence }))).get("Ich möchte")?.uncued).toBe(2);
});

test("only a grounded revision changing the expression qualifies", () => {
  const turn = { index: 1, speaker: "learner" as const, text: "Ich nehme ein Kaffee." };
  const change = { turnIndex: 1, said: turn.text, better: "Ich möchte einen Kaffee." };
  expect(expressionEvidence([turn], [change])[0]?.kind).toBe("corrected");
  for (const correction of [{ ...change, turnIndex: 2 }, { ...change, better: "Ich nehme einen Kaffee." }]) {
    expect(expressionEvidence([turn], [correction])[0]?.kind).toBe("uncued");
  }
});
