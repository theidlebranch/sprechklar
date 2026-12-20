import { familiarity, opportunities, type Evidence } from "../lib/guidance";
import type { CurriculumUnit } from "../lib/schemas/unit";
import { progression } from "../lib/learning-progress";
import { grammarTopics, practiceChoices } from "../lib/grammar";

type Practice = { unit: string; scenario: string; day: string; minutes: number; evidence?: Evidence[] };

// Prefer a cue or revision, then fewer uncued conversations and older dates.
// Activity arrives newest first, including conversations on the same day.
function recommend(sessions: Practice[], pool: CurriculumUnit[], start: string) {
  const history = familiarity(sessions);
  const candidates = opportunities.flatMap(([id, label]) => {
    const last = history.get(label);
    if (!last || (last.kind === "uncued" && last.day >= start)) return [];
    const unit = pool.find(u => u.scenarios.some(s => s.id === id));
    const scenario = unit?.scenarios.find(s => s.id === id);
    if (!unit || !scenario) return [];
    const reason = last.kind === "echo" ? "You used it right after your partner. Try it on your own this time."
      : last.kind === "corrected" ? "A report suggested changing this phrase. Give it another try."
      : "You’ve used it before, but not in the last seven days. Try it again here.";
    return [{ unit, scenario, label, reason, last }];
  });
  return candidates.sort((a, b) =>
    Number(a.last.kind === "uncued") - Number(b.last.kind === "uncued")
    || a.last.uncued - b.last.uncued || a.last.day.localeCompare(b.last.day))[0];
}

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
  const continuing = latest?.day === today;
  const suggestion = continuing ? undefined : recommend(sessions.filter(s => s.day <= today), pool, start);
  const featured = continuing ? previous : suggestion?.unit ?? pool[day % pool.length] ?? units[0];
  const completed = recent.filter(item => item.day === today && item.unit === featured?.id);
  const scenarios = featured?.scenarios ?? [];
  const offset = Math.floor(day / Math.max(pool.length, 1)) % Math.max(scenarios.length, 1);
  const next = suggestion?.scenario ?? [...scenarios.slice(offset), ...scenarios.slice(0, offset)]
    .find(item => !completed.some(done => done.scenario === item.id));
  return {
    featured, next, suggestion, finished: completed[0], conversations: recent.length,
    minutes: recent.reduce((sum, item) => sum + item.minutes, 0),
  };
}


export function recurringTopic(rows: (Parameters<typeof progression>[0][number] & {
  patternId: string; title: string;
})[], units: CurriculumUnit[]) {
  const groups = Map.groupBy(rows, row => row.patternId);
  const normalize = (value: string) => value.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  for (const history of groups.values()) {
    if (!["Recurring", "Needs attention again"].includes(progression(history).state)) continue;
    const name = normalize(history[0]!.title);
    const topic = grammarTopics.find(item => item.practice &&
      [item.title, item.german, item.practice.point].some(label => normalize(label) === name ||
        (label === "Dative basics" && /^(the )?(dative|dativ)( case)?$/.test(name))));
    if (topic && practiceChoices(units).some(choice => choice.level === topic.level &&
      topic.practice?.scenarios.includes(choice.scenarioId))) return topic;
  }
}

export function calendarWeek(today: string, sessions: { day: string }[]) {
  const date = new Date(today);
  const monday = date.getUTCDate() - ((date.getUTCDay() + 6) % 7);
  date.setUTCDate(monday);
  return Array.from({ length: 7 }, () => {
    const day = date.toISOString().slice(0, 10);
    date.setUTCDate(date.getUTCDate() + 1);
    return { day, count: day > today ? 0 : sessions.filter(item => item.day === day).length };
  });
}