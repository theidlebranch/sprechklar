import { expect, test } from "vitest";
import { sessionDate, sessionDuration, sessionTime, sessionWeek } from "./session-time";

test("groups sessions by their Berlin date including summer time", () => {
  const late = "2026-07-14T22:17:26.000Z";
  expect(sessionDate(late)).toBe("15 July 2026");
  expect(sessionTime(late)).toBe("00:17");
});

test("distinguishes short sessions and rounds elapsed time across a clock change", () => {
  const start = "2026-03-29T01:59:55+01:00";
  expect(sessionDuration(start, "2026-03-29T03:00:27+02:00")).toBe("<1 min");
  expect(sessionDuration(start, "2026-03-29T03:01:31+02:00")).toBe("2 min");
});

test("starts each week at Monday midnight in Berlin", () => {
  expect(sessionWeek("2026-03-29T21:59:59Z")).toBe("23 Mar 2026");
  expect(sessionWeek("2026-03-29T22:00:00Z")).toBe("30 Mar 2026");
  expect(sessionWeek("2027-01-01T10:00:00Z")).toBe("28 Dec 2026");
});
