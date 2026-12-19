export const learningRules = { recurring: 2, improving: 2, consistentMistakes: 3, consistent: 5, examples: 5 };
type Evidence = { sessionId: string; outcome: "mistake" | "independent" | "prompted" };

// Input is chronological. Multiple examples in one conversation count as one opportunity.
export function progression(history: Evidence[], rules = learningRules) {
  const attempts = new Map<string, Evidence["outcome"]>();
  const counts = { mistake: 0, independent: 0, prompted: 0 };
  for (const { sessionId, outcome } of history) {
    counts[outcome]++;
    if (outcome !== "prompted" && attempts.get(sessionId) !== "mistake") attempts.set(sessionId, outcome);
  }
  let affected = 0;
  let streak = 0;
  let state = "Observed";
  for (const outcome of attempts.values()) {
    if (outcome === "mistake") {
      affected++;
      streak = 0;
      if (state === "Consistent" || state === "Improving") state = "Needs attention again";
      else if (affected >= rules.recurring && state !== "Needs attention again") state = "Recurring";
    } else {
      streak++;
      if (affected >= rules.consistentMistakes && streak >= rules.consistent) state = "Consistent";
      else if (affected >= rules.recurring && streak >= rules.improving) state = "Improving";
    }
  }
  return { state, affected, counts, streak };
}
