import { expect, it } from "vitest";
import { speakingDetails } from "./speaking";

const session = {
  day: "2026-12-24", activeMs: 30000,
  stats: { average: 2, longest: 3, latency: 1, spoken: 2, typed: 0, corrections: 0, hints: 0, english: 0 },
};

it("orders replies by session, skips missing readings and combines timed sessions by day", () => {
  const {metrics, note} = speakingDetails([
    session, {...session, stats: {...session.stats, average: 4, latency: null, hints: null}},
    {...session, day: "2026-12-23", activeMs: null},
  ]);
  expect(metrics.map(m => m.points.map(p => p.value))).toEqual([[2,4,2], [1,1], [0,0,0], [1]]);
  expect(note).toContain("All your turns were spoken");
  expect(note).not.toContain("no hints");
});

it("limits each trend independently and avoids claims without evidence", () => {
  expect(speakingDetails([]).note).toBe("");
  const {metrics} = speakingDetails(Array.from({length: 16}, (_, i) =>
    ({...session, stats: {...session.stats, average: i}})));
  expect(metrics[0]?.points).toHaveLength(14);
  expect(metrics[0]?.points[0]?.value).toBe(13);
  expect(metrics[3]?.points[0]?.value).toBe(8);
});
