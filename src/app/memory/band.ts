import { learningRules, type progression } from "../../lib/learning-progress";

export function memoryBand({ state, streak }: ReturnType<typeof progression>) {
  if (state === "Recurring" || state === "Needs attention again" || !streak) return "Struggling";
  // A strong run also counts for patterns that never had enough mistakes to recur.
  return streak >= learningRules.consistent ? "Solid" : "Improving";
}
