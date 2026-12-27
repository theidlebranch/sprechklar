import { expect, it } from "vitest";
import { dailyPlot, speakingDetails } from "./speaking";

const session = {
  day: "2026-12-24", activeMs: 30000,
  stats: { average: 2, longest: 3, latency: 1, spoken: 2, typed: 0, corrections: 0, hints: 0, english: 0 },
};

const calendar = Array.from({length: 15}, (_, i) => ({key: "2026-12-" + (11 + i)}));

it("keeps all 14 calendar dates including gaps, today and unmeasured sessions", () => {
  const {metrics, note} = speakingDetails([
    session, {...session, stats: {...session.stats, average: 4, latency: null, hints: null}},
    {...session, day: "2026-12-22", activeMs: null},
    {...session, day: "2026-12-11"},
  ], calendar);
  expect(metrics[0]?.points.map(p => p.day)).toEqual(calendar.slice(1).map(d => d.key));
  expect(metrics.map(m => m.points.slice(-4).map(p => p.value))).toEqual([
    [2,null,3,null], [1,null,1,null], [0,null,0,null], [null,null,1,null],
  ]);
  expect(metrics[3]?.points.slice(-4).map(p => p.practiced)).toEqual([true,false,true,false]);
  expect(note).toContain("All your turns were spoken");
  expect(note).not.toContain("no hints");
  expect(speakingDetails([], calendar).note).toBe("");
});

it("spaces days evenly, drops to zero on idle days and breaks at missing measurements", () => {
  const {ticks, segments} = dailyPlot([
    {day: "2026-12-21", practiced: true, value: 5},
    {day: "2026-12-22", practiced: false, value: null},
    {day: "2026-12-23", practiced: true, value: null},
    {day: "2026-12-24", practiced: true, value: 0},
    {day: "2026-12-25", practiced: true, value: 10},
  ]);
  expect(ticks.map(t => t.x)).toEqual([0,25,50,75,100]);
  expect(ticks.map(t => t.y)).toEqual([53,99,null,99,7]);
  expect(segments.map(segment => segment.length)).toEqual([2,2]);
});
