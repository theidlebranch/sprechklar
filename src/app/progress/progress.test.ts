import { describe, expect, it } from "vitest";
import { suggested, durationLabel, formatMinutes, growthSeries, progressSummary, ranges } from "./progress";

const today = "2026-03-30";
const essentials = ["ich möchte", "hallo", "danke", "wie bitte"].map(label => ({ label, meaning: label }));
const base = { id: "1", title: "Coffee", day: today, minutes: 0.3, hasReport: true, words: ["ich", "möchte"], expressions: ["ich möchte", "hallo", "danke"] };

describe("Real progress", () => {
  it("keeps a deleted transcript on the calendar without adding words, reuse or expressions", () => {
    const deleted = { ...base, id: "removed", hasReport: false, transcriptDeleted: true, words: [], expressions: [] };
    const summary = progressSummary(today, [base, deleted], essentials);
    expect(summary.minutes).toBe(0.6);
    expect(summary.days.at(-1)?.sessions[1]).toMatchObject({ id: "removed", transcriptDeleted: true, hasReport: false });
    expect(summary.daily.at(-1)).toMatchObject({ count: 2, reused: 0 });
    expect(summary.groups[2]?.items).toHaveLength(3);
  });

  it("counts unique forms and groups repeated expressions by conversation", () => {
    const summary = progressSummary(today, [
      base,
      { ...base, id: "2", expressions: ["hallo", "hallo", "danke"], words: ["ich", "gehe"] },
      { ...base, id: "3", day: "2025-03-29", expressions: ["danke"], words: ["ging", "ich"] },
    ], essentials);
    expect(summary.words).toBe(4);
    expect(summary.used).toBe(3);
    expect(summary.groups.map(group => group.items.map(item => item.label))).toEqual([
      ["danke"], ["hallo"], ["ich möchte"], ["wie bitte"],
    ]);
    expect(summary.daily[0]?.count).toBe(2);
    expect(summary.daily.at(-1)?.count).toBe(4);
    expect(formatMinutes(summary.minutes)).toBe("<1");
  });

  it("dates reuse to the second distinct conversation even when sessions arrive out of order", () => {
    const { daily } = progressSummary(today, [
      { ...base, id: "4", words: ["ich", "ich", "ging"] },
      { ...base, id: "1", day: "2026-03-16", words: ["ich", "ich", "gehe"] },
      { ...base, id: "3", day: "2026-03-23", words: ["ich", "bitte"] },
      { ...base, id: "2", day: "2026-03-23", words: ["bitte"] },
    ], essentials);
    expect([daily.at(-15), daily.at(-8), daily.at(-1)].map(point => point?.reused)).toEqual([0, 2, 2]);
    expect(growthSeries(daily, 21, "reused")).toMatchObject({ total: 2, gained: 2 });
    expect(growthSeries(daily, 21)).toMatchObject({ total: 4, gained: 4 });
  });

  it("retains reused forms from before the selected period without claiming new growth", () => {
    const { daily } = progressSummary(today, [
      { ...base, day: "2025-02-01" },
      { ...base, id: "2", day: "2025-02-02" },
    ], essentials);
    expect(growthSeries(daily, 21, "reused")).toMatchObject({ total: 2, gained: 0 });
  });

  it("spans DST with Monday-first calendar columns, no future dates and report availability", () => {
    const { days } = progressSummary(today, [base, { ...base, day: "2026-03-29", hasReport: false }], essentials);
    expect(days.length % 7).toBe(1);
    expect(new Set(days.map(day => day.key)).size).toBe(days.length);
    expect(days.at(-1)?.key).toBe(today);
    expect(days.at(-2)?.sessions).toEqual([{ id: "1", title: "Coffee", minutes: 0.3, hasReport: false }]);
  });

  it.each(ranges)("renders empty and flat %i day growth without dividing by zero", period => {
    for (const sessions of [[], [{ ...base, day: "2025-03-29" }]]) {
      const { daily } = progressSummary(today, sessions, essentials);
      const { points, gained } = growthSeries(daily, period);
      expect(gained).toBe(0);
      expect(points).toHaveLength(period);
      expect(points.every(point => point.y >= 0 && point.y <= 100)).toBe(true);
    }
  });
});

it("shows seven daily changes and excludes the baseline from the gain", () => {
  const { daily } = progressSummary(today, [
    { ...base, day: "2026-03-23", words: ["ich"] },
    { ...base, day: "2026-03-24", words: ["ich", "gehe"] },
    base,
  ], essentials);
  const series = growthSeries(daily, 7);
  expect(series.points.map(p => p.added)).toEqual([1, 0, 0, 0, 0, 0, 1]);
  expect(series.gained).toBe(2);
});

it("counts the Monday week, 52 calendar columns and exposure once per conversation", () => {
  const summary = progressSummary(today, [base, { ...base, id: "2", words: ["ich", "ich", "du"] },
    { ...base, id: "3", day: "2026-03-29", words: ["ich", "du"] }], essentials);
  expect(summary.week).toBe(2);
  expect(summary.wordDays).toBe(2);
  expect(summary.days).toHaveLength(51 * 7 + 1);
  expect(summary.exposure).toEqual([1,1,1]);
  expect(durationLabel(null)).toBe("—");
  expect(durationLabel(0)).toBe("0 s");
  expect(durationLabel(62000)).toBe("1m 2s");
});

it("prioritises unused scenario phrases and fills remaining slots without duplicates", () => {
  const list = ["Vielen Dank","Noch einmal","Ich möchte","Ich esse gern","Nein danke"].map(label => ({label,meaning:label}));
  const { groups } = progressSummary(today, [{...base, expressions:["Ich möchte"]}], list);
  expect(suggested(groups,{scenario:"order-coffee",unit:"open"}).map(item => item.label))
    .toEqual(["Ich esse gern","Nein danke","Noch einmal"]);
});
