import { lessonEssentials } from "../lib/essentials";
import { expect, it } from "vitest";
import { loadCurriculum } from "../server/curriculum";
import { calendarWeek } from "./today";

const units = await loadCurriculum();
const today = "2026-03-30";
it("offers two starter expressions from the current collection for each lesson", () => {
  for (const unit of units) expect(lessonEssentials(unit.id)).toHaveLength(2);
});

it("counts repeated conversations on one day and resets on Monday", () => {
  const sessions = ["2026-03-22", "2026-03-29", "2026-03-29", today].map(day => ({ day }));
  expect(calendarWeek("2026-03-29", sessions).map(item => item.count)).toEqual([0,0,0,0,0,0,2]);
  expect(calendarWeek(today, sessions).map(item => item.count)).toEqual([1,0,0,0,0,0,0]);
});
