import { lessonEssentials } from "../lib/essentials";
import { describe, expect, it } from "vitest";
import { loadCurriculum } from "../server/curriculum";
import { calendarWeek, recurringTopic, todaySummary } from "./today";
import { early } from "./art/early";
import { late } from "./art/late";

const units = await loadCurriculum();
const today = "2026-03-30";
const order = { id: "first", day: today, unit: "a1-u09-food", scenario: "order-coffee", minutes: 5 };

describe("Today", () => {
  it("counts the last seven Berlin days including clock changes", () => {
    const sessions = ["2026-03-29","2026-03-24","2026-03-23"].map(day => ({ ...order, day }));
    expect(todaySummary({ sessions, today }, units)).toMatchObject({ finished: undefined, conversations: 2, minutes: 10 });
  });
  it("continues the current lesson and stops once all its scenarios have been completed", () => {
    const {featured, next} = todaySummary({ sessions: [order], today }, units);
    expect(featured?.id).toBe(order.unit);
    expect(next?.id).not.toBe(order.scenario);
    const sessions = featured!.scenarios.map(item => ({...order, scenario:item.id}));
    expect(todaySummary({ sessions, today }, units).next).toBeUndefined();
  });
  it("rotates through all illustrated A1 lessons and their scenarios without daily content updates", () => {
    const ids = units.filter(unit => unit.level === "A1").map(unit => unit.id);
    expect([...Object.keys(early), ...Object.keys(late), "a1-u09-food", "a1-u18-health"].sort()).toEqual(ids.sort());
    const cycle = Array.from({length: ids.length * 4}, (_, i) =>
      todaySummary({sessions: [], today: new Date(Date.UTC(2026, 2, 1+i)).toISOString().slice(0,10)}, units));
    expect(new Set(cycle.slice(0, ids.length).map(x => x.featured?.id)).size).toBe(ids.length);
    for (const unit of units.filter(u => u.level === "A1")) {
      const shown = cycle.filter(x => x.featured?.id === unit.id).map(x => x.next?.id);
      expect(new Set(shown)).toEqual(new Set(unit.scenarios.map(s => s.id)));
    }
  });
  it("stays at the last practised level", () => {
    const session = { ...order, day: "2026-03-29", unit: "a2-u07-restaurant" };
    expect(todaySummary({ sessions: [session], today }, units).featured?.level).toBe("A2");
  });
});

it("offers two starter expressions from the current collection for each lesson", () => {
  for (const unit of units) expect(lessonEssentials(unit.id)).toHaveLength(2);
});

it("revisits saved expressions after seven days and prioritises cues without changing level or completion", () => {
  const older = { ...order, day: "2026-03-23", evidence: [{ label: "Ich möchte", kind: "uncued" as const }] };
  const cue = { ...older, day: "2026-03-29", evidence: [{ label: "Wo ist", kind: "echo" as const }] };
  const recent = { ...older, day: cue.day };
  expect(todaySummary({ today, sessions: [older] }, units).next?.id).toBe("order-coffee");
  expect(todaySummary({ today, sessions: [recent, older] }, units).suggestion).toBeUndefined();
  expect(todaySummary({ today, sessions: [cue, older] }, units).next?.id).toBe("map");
  expect(todaySummary({ today, sessions: [{ ...cue, unit: "a2-u06-shopping" }] }, units).suggestion).toBeUndefined();
  expect(todaySummary({ today, sessions: [order, cue] }, units).suggestion).toBeUndefined();
});

it("counts repeated conversations on one day and resets on Monday", () => {
  const sessions = ["2026-03-22", "2026-03-29", "2026-03-29", today].map(day => ({ day }));
  expect(calendarWeek("2026-03-29", sessions).map(item => item.count)).toEqual([0,0,0,0,0,0,2]);
  expect(calendarWeek(today, sessions).map(item => item.count)).toEqual([1,0,0,0,0,0,0]);
});

it("only suggests active, reviewed memory matches from separate conversations", () => {
  const row = { patternId: "case", title: "Dative", outcome: "mistake" as const, sessionId: "a" };
  const recurring = [row, { ...row, sessionId: "b" }];
  expect(recurringTopic([row, row], units)).toBeUndefined();
  expect(recurringTopic(recurring, units)?.id).toBe("A1-08");
  expect(recurringTopic(recurring.map(item => ({ ...item, title: "unknown" })), units)).toBeUndefined();
  expect(recurringTopic([...recurring, ...["c","d"].map(sessionId =>
    ({ ...row, sessionId, outcome: "independent" as const }))], units)).toBeUndefined();
});
