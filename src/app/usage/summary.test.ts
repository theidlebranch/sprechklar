import { expect, test } from "vitest";
import { summarize } from "./summary";

test("includes both boundary days, fills gaps and breaks down the same usage in both directions", () => {
  const row = { day: "2026-01-03", operation: "reply", provider: "a", model: "one", input: 20, output: 5, cached: 10 };
  const rows = [row, { ...row, day: "2025-12-27" }, { ...row, day: "2025-12-28", operation: "goals" },
    { ...row, provider: "b", model: "two", cached: null }];
  const summary = summarize(rows, row.day, 7, true);
  expect(summary.days).toHaveLength(7);
  expect(summary.days[1]).toMatchObject({ input: 0, output: 0, cached: null });
  expect(summary.totals).toEqual({ input: 60, output: 15, cached: 20 });
  expect(summary.breakdown[0]?.details.map(d => d.label)).toEqual(["goals", "reply"]);
  expect(summary.breakdown[1]?.cached).toBeNull();
  const operations = summarize(rows, row.day, 7, false);
  expect(operations.breakdown[0]).toMatchObject({ label: "reply", input: 40, output: 10, cached: 10 });
  expect(operations.breakdown[0]?.details.map(d => d.label)).toEqual(["a · one", "b · two"]);
});

test("uses individual timed attempts for latency and counts untimed calls", () => {
  const row = {day:"2026-01-03", operation:"goals", provider:"a", model:"one", input:1, output:2, cached:null};
  expect(summarize([{...row, calls: 4, durations:[900, 100, 200]}], row.day, 7, false).breakdown[0])
    .toMatchObject({calls:4, median:200, p95:900});
});

test("counts attempts only within the selected period independently of the breakdown", () => {
  const row = {day:"2026-01-03", operation:"reply", provider:"a", model:"one", input:2, output:1, cached:null};
  const rows = [{...row, calls:4}, {...row, model:"two"}, {...row, day:"2025-12-01", calls:3}];
  for (const byModel of [false,true]) {
    expect(summarize(rows,row.day,30,byModel).calls).toBe(5);
    expect(summarize(rows,row.day,90,byModel).calls).toBe(8);
    expect(summarize([],row.day,7,byModel).calls).toBe(0);
  }
});
