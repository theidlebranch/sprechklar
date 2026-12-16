import { expect, it } from "vitest";
import type { RecallResult } from "../../lib/recall";
import { recallSummary } from "./recall";

function result(outcome: RecallResult["outcome"], label = "Brot"): RecallResult {
  return {
    id: label.toLowerCase(), label, outcome,
    evidence: outcome === "unused" ? [] : [{ turnIndex: 1, said: label, outcome }],
  };
}

it("counts each target once per conversation using its saved outcome and latest label", () => {
  const independent = result("independent");
  independent.evidence.unshift({ turnIndex: 0, said: "Brot", outcome: "prompted" });
  const latest = { id: "4", hasReport: true, recall: [independent, independent, result("unused", "Kaffee")] };
  expect(recallSummary([
    latest, latest,
    { id: "3", hasReport: true, recall: [result("prompted")] },
    { id: "2", hasReport: true, recall: [result("corrected")] },
    { id: "1", hasReport: true, recall: [result("unused", "brot")] },
  ])).toEqual([
    { id: "brot", label: "Brot", latest: "4", counts: { independent: 1, prompted: 1, corrected: 1, unused: 1 } },
    { id: "kaffee", label: "Kaffee", latest: "4", counts: { independent: 0, prompted: 0, corrected: 0, unused: 1 } },
  ]);
});

it("omits legacy reports, conversations without targets and deleted transcripts", () => {
  expect(recallSummary([
    { id: "1", hasReport: true },
    { id: "2", hasReport: true, recall: [] },
    { id: "3", hasReport: false, recall: [result("independent")] },
  ])).toEqual([]);
});
