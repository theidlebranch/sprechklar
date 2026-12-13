import { describe, expect, it } from "vitest";
import { formatMinutes, growthSeries, progressSummary, ranges } from "./progress";

const today = "2026-03-30";
const essentials = ["ich möchte", "hallo", "danke", "wie bitte"].map(label => ({ label, meaning: label }));
const base = { id: "1", title: "Coffee", day: today, minutes: 0.3, hasReport: true, words: ["ich", "möchte"], expressions: ["ich möchte", "hallo", "danke"] };

describe("Real progress", () => {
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
    expect(summary.weekly[0]?.count).toBe(2);
    expect(summary.weekly.at(-1)?.count).toBe(4);
    expect(formatMinutes(summary.minutes)).toBe("<1");
  });

  it("dates reuse to the second distinct conversation even when sessions arrive out of order", () => {
    const { weekly } = progressSummary(today, [
      { ...base, id: "4", words: ["ich", "ich", "ging"] },
      { ...base, id: "1", day: "2026-03-16", words: ["ich", "ich", "gehe"] },
      { ...base, id: "3", day: "2026-03-23", words: ["ich", "bitte"] },
      { ...base, id: "2", day: "2026-03-23", words: ["bitte"] },
    ], essentials);
    expect(weekly.slice(-3).map(point => point.reused)).toEqual([0, 2, 2]);
    expect(growthSeries(weekly, 4, "reused")).toMatchObject({ total: 2, gained: 2 });
    expect(growthSeries(weekly, 4)).toMatchObject({ total: 4, gained: 4 });
  });

  it("retains reused forms from before the selected period without claiming new growth", () => {
    const { weekly } = progressSummary(today, [
      { ...base, day: "2025-02-01" },
      { ...base, id: "2", day: "2025-02-02" },
    ], essentials);
    expect(growthSeries(weekly, 4, "reused")).toMatchObject({ total: 2, gained: 0 });
  });

  it("spans DST with Monday-first calendar columns, no future dates and report availability", () => {
    const { days } = progressSummary(today, [base, { ...base, day: "2026-03-29", hasReport: false }], essentials);
    expect(days.length % 7).toBe(1);
    expect(new Set(days.map(day => day.key)).size).toBe(days.length);
    expect(days.at(-1)?.key).toBe(today);
    expect(days.at(-2)?.sessions).toEqual([{ id: "1", title: "Coffee", minutes: 0.3, hasReport: false }]);
  });

  it.each(ranges)("renders empty and flat %i week growth without dividing by zero", weeks => {
    for (const sessions of [[], [{ ...base, day: "2025-03-29" }]]) {
      const { weekly } = progressSummary(today, sessions, essentials);
      const { points, gained } = growthSeries(weekly, weeks);
      expect(gained).toBe(0);
      expect(points).toHaveLength(weeks + 1);
      expect(points.every(point => point.y >= 0 && point.y <= 100)).toBe(true);
    }
  });
});
