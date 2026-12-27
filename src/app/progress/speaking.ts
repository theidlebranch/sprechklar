import type { getActivity } from "../../server/activity";

type Session = Pick<NonNullable<Awaited<ReturnType<typeof getActivity>>>["sessions"][number], "day" | "activeMs" | "stats">;
const recent = 14;
const minutesInMs = 60_000;

export function speakingDetails(sessions: readonly Session[], calendar: readonly { key: string }[]) {
  const days = calendar.slice(-recent).map(({key}) => ({
    day: key, sessions: sessions.filter(session => session.day === key),
  }));
  function series(key: "average" | "latency" | "corrections" | "activeMs") {
    return days.map(({day, sessions}) => {
      const values = sessions.map(s => key === "activeMs" ? s.activeMs : s.stats[key])
        .filter(value => value !== null);
      const sum = values.reduce((total, value) => total + value, 0);
      const practiced = sessions.length > 0;
      const value = !values.length ? null : key === "activeMs" ? sum / minutesInMs
        : key === "corrections" ? sum : sum / values.length;
      return {day, practiced, value};
    });
  }
  const metrics = [
    { title: "Words per reply", unit: " words", points: series("average"),
      caption: "Daily mean of conversation averages for words per reply." },
    { title: "Pause before speaking", unit: " s", points: series("latency"),
      caption: "Daily mean of conversation averages for the pause after playback." },
    { title: "Edits before sending", unit: "", points: series("corrections"),
      caption: "Dictated replies you edited before sending, counted once per reply." },
    { title: "Speaking time per day", unit: " min", points: series("activeMs"),
      caption: "Time spent speaking and typing each day, excluding breaks." },
  ];
  const rows = days.flatMap(day => day.sessions.map(s => s.stats));
  function total(key: "spoken" | "typed" | "english" | "hints") {
    return rows.some(row => row[key] === null) ? null : rows.reduce((sum,row) => sum + (row[key] ?? 0), 0);
  }
  const spoken = total("spoken"), typed = total("typed"), english = total("english"), hints = total("hints");
  const notes: string[] = [];
  if (spoken !== null && typed !== null && spoken + typed > 0) {
    notes.push(typed === 0 ? "✓ All your turns were spoken." : `${spoken} of ${spoken + typed} turns were spoken.`);
  }
  if (rows.length && english === 0 && hints === 0) notes.push("No English fallbacks and no hints in these sessions.");
  else if (rows.length) {
    if (english !== null) notes.push(`${english} ${english === 1 ? "turn" : "turns"} with English fallbacks.`);
    if (hints !== null) notes.push(`${hints} ${hints === 1 ? "turn" : "turns"} with hints.`);
  }
  return { metrics, note: notes.join(" ") };
}

// Inactive dates touch the baseline. Missing measurements break the line.
export function dailyPlot(points: ReturnType<typeof speakingDetails>["metrics"][number]["points"]) {
  const peak = Math.max(...points.map(p => p.value ?? 0)) || 1;
  const segments: {x: number; y: number}[][] = [];
  let segment: {x: number; y: number}[] = [];
  const ticks = points.map(({day, value, practiced}, i) => {
    const x = 100 * i / Math.max(1, points.length - 1);
    if (practiced && value === null) {
      segment = [];
      return {day, x, y: null};
    }
    const y = 99 - 92 * (value ?? 0) / peak;
    if (!segment.length) segments.push(segment);
    segment.push({x, y});
    return {day, x, y};
  });
  return {ticks, segments};
}
