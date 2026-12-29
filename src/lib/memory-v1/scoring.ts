import { skills, type SkillId } from "./skills";

export type Status = "work" | "getting" | "strong" | "new";
export type Outcome = "correct" | "mistake" | "prompted";

export interface Observation {
  skillId: SkillId;
  sessionId: string;
  date: string;
  turn: number;
  quote: string;
  correction?: string;
  outcome: Outcome;
}

export const RULES = {
  window: 10,
  perSession: 3,
  minAttempts: 4,
  minSessions: 2,
  strongSessions: 3,
  strongAt: 0.85,
  workBelow: 0.5,
  focusCount: 3,
  trendDifference: 2,
} as const;

export function observationKey(o: Observation) {
  const quote = o.quote.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return [o.sessionId, o.turn, o.skillId, quote].join("|");
}

function recent<T extends Observation>(rows: readonly T[]) {
  const uses = new Map<string, number>();
  const result: T[] = [];
  for (const row of rows) {
    const n = uses.get(row.sessionId) ?? 0;
    if (n >= RULES.perSession) continue;
    uses.set(row.sessionId, n + 1);
    result.push(row);
    if (result.length === RULES.window) break;
  }
  return result;
}

const successes = (rows: Observation[]) => rows.filter(o => o.outcome === "correct").length;
const newest = (a: Observation, b: Observation) => Date.parse(b.date) - Date.parse(a.date);

// One skill at a time. When the same attempt appears twice the last entry wins.
export function summarise<T extends Observation>(all: readonly T[]) {
  const unique = new Map(all.map(o => [observationKey(o), o]));
  const evidence = [...unique.values()].sort((a, b) => newest(a, b) || b.turn - a.turn);
  // Apply the caps separately so prompted examples never displace scored uses.
  const counted = recent(evidence.filter(o => o.outcome !== "prompted"));
  const ring = recent(evidence).reverse();
  const attempts = counted.length;
  const correct = successes(counted);
  const sessions = new Set(counted.map(o => o.sessionId)).size;

  let status: Status = "new";
  if (attempts >= RULES.minAttempts && sessions >= RULES.minSessions) {
    const rate = correct / attempts;
    if (rate < RULES.workBelow) status = "work";
    else if (rate >= RULES.strongAt && sessions >= RULES.strongSessions) status = "strong";
    else status = "getting";
  }

  let trend: "up" | "down" | null = null;
  if (attempts === RULES.window) {
    const half = RULES.window / 2;
    const change = successes(counted.slice(0, half)) - successes(counted.slice(half));
    if (Math.abs(change) >= RULES.trendDifference) trend = change > 0 ? "up" : "down";
  }
  return { status, trend, attempts, correct, sessions, evidence, ring };
}

export function buildMemory<T extends Observation>(observations: readonly T[]) {
  const bySkill = Map.groupBy(observations, o => o.skillId);
  const rows = skills.flatMap(skill => {
    const examples = bySkill.get(skill.id);
    return examples ? [{ skill, ...summarise(examples) }] : [];
  });
  const missed = (row: typeof rows[number]) => row.attempts - row.correct;
  const focus = rows.filter(row => row.status === "work")
    .sort((a, b) => missed(b) - missed(a) || newest(a.evidence[0]!, b.evidence[0]!))
    .slice(0, RULES.focusCount);
  return { rows, focus };
}
