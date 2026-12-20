import { lessonEssentials } from "../../lib/essentials";
import { familiarity, opportunities, type Evidence } from "../../lib/guidance";
type Session = {
  id: string;
  title: string;
  day: string;
  minutes: number;
  hasReport: boolean;
  transcriptDeleted?: boolean;
  words: readonly string[];
  evidence?: Evidence[];
  expressions: readonly string[];
};
type Expression = { label: string; meaning: string };

export const ranges = [7, 14, 21] as const;
const calendarWeeks = 52;
const weekLength = 7;

const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const month = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });

// Days are already Berlin-local dates. UTC arithmetic keeps offsets stable across DST.
function offsetDate(today: string, offset: number) {
  const date = new Date(today);
  date.setUTCDate(date.getUTCDate() + offset);
  return date;
}

export function progressSummary(today: string, sessions: readonly Session[], essentials: readonly Expression[]) {
  const exposure = new Map<string, number>();
  const firstUse = new Map<string, string>();
  const secondUse = new Map<string, string>();
  const uses = new Map<string, number>();
  const sessionsByDate = new Map<string, Pick<Session, "id" | "title" | "minutes" | "hasReport" | "transcriptDeleted">[]>();
  let minutes = 0;
  // Process in date order so each form enters each series on the correct day.
  const chronological = [...sessions].sort((a, b) => a.day.localeCompare(b.day));
  for (const session of chronological) {
    minutes += session.minutes;
    for (const word of new Set(session.words)) {
      exposure.set(word, (exposure.get(word) ?? 0) + 1);
      if (!firstUse.has(word)) firstUse.set(word, session.day);
      else if (!secondUse.has(word)) secondUse.set(word, session.day);
    }
    for (const label of new Set(session.expressions)) uses.set(label, (uses.get(label) ?? 0) + 1);
    const list = sessionsByDate.get(session.day) ?? [];
    const { id, title, hasReport, minutes: elapsed, transcriptDeleted } = session;
    list.push({ id, title, hasReport, minutes: elapsed, transcriptDeleted });
    sessionsByDate.set(session.day, list);
  }

  const history = familiarity(sessions);
  const expressions = essentials.map(({ label, meaning }) => ({
    label, meaning, count: uses.get(label) ?? 0, last: history.get(label),
    example: opportunities.find(item => item[1] === label)?.[2],
  }));
  const groups = ["3+ conversations", "2 conversations", "1 conversation", "Still to try"].map((title, i) => ({
    title, items: expressions.filter(item => Math.min(item.count, 3) === 3 - i),
  }));

  const weekday = (new Date(today).getUTCDay() + 6) % weekLength;
  const length = (calendarWeeks - 1) * weekLength + weekday + 1;
  const days = Array.from({ length }, (_, i) => {
    const date = offsetDate(today, i - length + 1);
    const key = date.toISOString().slice(0, 10);
    return {
      key,
      label: shortDate.format(date),
      month: i % weekLength === 0 && date.getUTCDate() <= weekLength ? month.format(date) : null,
      sessions: sessionsByDate.get(key) ?? [],
    };
  });

  // Map insertion order follows the date of the first qualifying conversation.
  const firstDates = [...firstUse.values()];
  const secondDates = [...secondUse.values()];
  let reused = 0;
  let count = 0;
  const maxDays = Math.max(...ranges);
  const daily = Array.from({ length: maxDays + 1 }, (_, i) => {
    const date = offsetDate(today, i - maxDays);
    const key = date.toISOString().slice(0, 10);
    while (count < firstDates.length && firstDates[count]! <= key) count++;
    while (reused < secondDates.length && secondDates[reused]! <= key) reused++;
    return { date: shortDate.format(date), count, reused };
  });

  return {
    week: days.slice(-weekday - 1).reduce((n,d) => n + d.sessions.length, 0),
    exposure: [1,2,3].map(n => [...exposure.values()].filter(count => Math.min(count, 3) === n).length),
    wordDays: new Set(sessions.filter(s => s.words.length).map(s => s.day)).size,
    minutes, days, daily, groups, words: firstUse.size,
    used: expressions.filter(item => item.count > 0).length,
  };
}

export type Summary = ReturnType<typeof progressSummary>;

export function growthSeries(daily: Summary["daily"], period: typeof ranges[number], metric: "count" | "reused" = "count") {
  const window = daily.slice(-period - 1);
  const points = window.slice(1).map((point, i) => ({
    date: point.date, count: point[metric], added: point[metric] - window[i]![metric],
  }));
  const first = window[0]![metric];
  const total = points.at(-1)!.count;
  return { total, gained: total - first, points: points.map(({ date, count, added }, i) => ({
    date, count, added, x: (i / (period - 1)) * 100, y: 92 - 84 * (count - first) / Math.max(1, total - first),
  })) };
}

export function formatMinutes(minutes: number) {
  return minutes > 0 && minutes < 1 ? "<1" : String(Math.round(minutes));
}

export function suggested(groups: Summary["groups"], last?: { scenario: string; unit: string }) {
  const priority: string[] = [
    ...opportunities.filter(([id]) => id === last?.scenario).map(([,label]) => label),
    ...lessonEssentials(last?.unit ?? "").map(item => item.label),
    "Noch einmal", "Ich habe eine Frage", "Vielen Dank",
  ];
  const unused = groups.at(-1)!.items;
  return [...new Set([...priority, ...unused.map(item => item.label)])]
    .flatMap(label => unused.find(item => item.label === label) ?? []).slice(0, 3);
}

export function durationLabel(ms: number | null) {
  if (ms === null) return "—";
  if (ms > 0 && ms < 1000) return "<1 s";
  const seconds = Math.round(ms / 1000);
  return seconds < 60 ? seconds + " s" : Math.floor(seconds / 60) + "m " + seconds % 60 + "s";
}
