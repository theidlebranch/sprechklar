import type { CurriculumUnit } from "../lib/schemas/unit";

type Practice = { unit: string; scenario: string; day: string; minutes: number };

// Use Berlin calendar dates, never elapsed hours since midnight (DST).
export function todaySummary<T extends Practice>({ sessions, today }: { sessions: T[]; today: string }, units: CurriculumUnit[]) {
  const first = new Date(today);
  first.setUTCDate(first.getUTCDate() - 6);
  const start = first.toISOString().slice(0, 10);
  const recent = sessions.filter(item => item.day >= start && item.day <= today);
  const latest = sessions.find(item => units.some(unit => unit.id === item.unit));
  const previous = units.find(unit => unit.id === latest?.unit);
  const pool = units.filter(unit => unit.level === (previous?.level ?? "A1"));
  const day = Math.floor(Date.parse(today) / 86_400_000);
  // Continue the lesson once started. Otherwise rotate by day at the last
  // practised level and vary the opening scenario on each pass through it.
  const featured = latest?.day === today ? previous : pool[day % pool.length] ?? units[0];
  const completed = recent.filter(item => item.day === today && item.unit === featured?.id);
  const scenarios = featured?.scenarios ?? [];
  const offset = Math.floor(day / Math.max(pool.length, 1)) % Math.max(scenarios.length, 1);
  const next = [...scenarios.slice(offset), ...scenarios.slice(0, offset)]
    .find(item => !completed.some(done => done.scenario === item.id));
  return {
    featured, next, finished: completed[0], conversations: recent.length,
    minutes: recent.reduce((sum, item) => sum + item.minutes, 0),
  };
}
