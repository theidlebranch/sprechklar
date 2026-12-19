import { expect, test } from "vitest";
import { Speaking } from "../../../lib/schemas/speaking";
import { turnMetrics } from "../../../server/conversation/speaking";
import { Activity } from "./activity";

const at = (ms: number) => new Date(ms).toISOString();

test("typing excludes idle gaps, anchoring latency at first edit", () => {
  const draft = new Activity();
  draft.data.partnerTtsEndedAt = at(100);
  draft.typed(300);
  draft.typed(350);
  draft.typed(5000);
  draft.simplified();
  draft.heard();
  expect(turnMetrics("hi", Speaking.parse(draft.data))).toMatchObject({
    activeMs: 50, inputMode: "typed", responseLatencyMs: 200, editDistance: null, hintTierUsed: 1,
  });
});

test("final takes preserve exact characters and omit pauses", () => {
  const draft = new Activity();
  draft.data.takes.push({ start: at(200), end: at(900), text: " Ä", confidence: 0 },
    { start: at(3000), end: at(3100), text: "ß", confidence: null });
  expect(turnMetrics("Äß", Speaking.parse(draft.data))).toMatchObject({
    rawSttText: " Äß", editDistance: 1, speakingMs: 800, activeMs: 800, inputMode: "spoken",
    responseLatencyMs: null, sttConfidence: 0,
  });
  expect(Speaking.safeParse({ ...draft.data, hintTierUsed: 4 }).success).toBe(false);
  expect(turnMetrics("legacy")).toEqual({ sentText: "legacy" });
});
