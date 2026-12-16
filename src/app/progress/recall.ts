import type { RecallResult } from "../../lib/recall";

export const outcomes = {
  independent: "Used independently",
  prompted: "Repeated after a prompt",
  corrected: "Used with a correction",
  unused: "Not used",
} satisfies Record<RecallResult["outcome"], string>;

export const outcomeOrder = Object.keys(outcomes) as RecallResult["outcome"][];

type Session = { id: string; hasReport: boolean; recall?: readonly RecallResult[] };
type Target = {
  id: string;
  label: string;
  latest: string;
  counts: Record<RecallResult["outcome"], number>;
};

// Activity arrives newest first. Keep the latest spelling and report link.
export function recallSummary(sessions: readonly Session[]) {
  const targets = new Map<string, Target>();
  const seen = new Set<string>();
  for (const session of sessions) {
    if (!session.hasReport || seen.has(session.id)) continue;
    seen.add(session.id);
    const counted = new Set<string>();
    for (const { id, label, outcome } of session.recall ?? []) {
      if (counted.has(id)) continue;
      counted.add(id);
      const target = targets.get(id) ?? {
        id, label, latest: session.id,
        counts: { independent: 0, prompted: 0, corrected: 0, unused: 0 },
      };
      target.counts[outcome]++;
      targets.set(id, target);
    }
  }
  return Array.from(targets.values());
}
