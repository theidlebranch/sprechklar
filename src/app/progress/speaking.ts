import type { getActivity } from "../../server/activity";

type Session = Pick<NonNullable<Awaited<ReturnType<typeof getActivity>>>["sessions"][number], "day" | "activeMs" | "stats">;
const recent = 14;
const minutesInMs = 60_000;

export function speakingDetails(sessions: readonly Session[]) {
  const ordered = sessions.slice().reverse();
  function series(key: "average" | "latency" | "corrections") {
    return ordered.flatMap(({day, stats}) => {
      const value = stats[key];
      return value === null ? [] : [{day, value}];
    }).slice(-recent);
  }
  const totals = new Map<string, number>();
  for (const {day, activeMs} of ordered) {
    if (activeMs !== null) totals.set(day, (totals.get(day) ?? 0) + activeMs);
  }
  const days = Array.from(totals, ([day, ms]) => ({day, value: ms / minutesInMs})).slice(-recent);
  const metrics = [
    { title: "Words per reply", unit: " words", points: series("average"),
      caption: "Average words per reply in each conversation. Higher means longer answers." },
    { title: "Pause before speaking", unit: " s", points: series("latency"),
      caption: "Average time from the end of playback to the start of your reply." },
    { title: "Edits before sending", unit: "", points: series("corrections"),
      caption: "Dictated replies you edited before sending, counted once per reply." },
    { title: "Speaking time per day", unit: " min", points: days,
      caption: "Time spent speaking and typing each day, excluding breaks." },
  ];
  const rows = sessions.slice(0, recent).map(s => s.stats);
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
