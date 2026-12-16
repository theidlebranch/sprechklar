import { createHash } from "node:crypto";
import type { OpenSetup } from "./schemas/open-practice";
import type { RecallResult } from "./recall";
import { grammarTopics, practiceChoices } from "./grammar";
import { opportunities, type Evidence } from "./guidance";
import type { CurriculumUnit } from "./schemas/unit";

type Outcome = "independent" | "prompted" | "corrected";

export type Practice = {
  id: string;
  level?: CurriculumUnit["level"];
  day: string;
  unit: string;
  scenario: string;
  title: string;
  hasReport: boolean;
  hasTrustedTurns?: boolean;
  grammarId?: string;
  focus?: string;
  grammar?: { id: string; outcome: Outcome }[];
  evidence?: Evidence[];
  recall?: RecallResult[];
  open?: OpenSetup;
};

export type Sequence = {
  key: string;
  title: string;
  reason: string;
  example: string;
  grammarId?: string;
  focus?: string;
  manualTarget?: string;
  choices: { open?: OpenSetup; unitId: string; scenarioId: string; title: string }[];
  entries: { id: string; day: string; title: string; status: string }[];
};

type Topic = Pick<Sequence, "key" | "grammarId" | "focus" | "title"> & {
  scenarios: string[];
  examples: string[];
};

const phrases = [...new Set(opportunities.map(([, label]) => label))];
const topics: Topic[] = [
  ...grammarTopics.flatMap(({ id, practice }) => practice ? [{
    key: "grammar:" + id, grammarId: id, focus: undefined, title: practice.point,
    scenarios: practice.scenarios, examples: practice.examples,
  }] : []),
  ...phrases.map(focus => {
    const pairs = opportunities.filter(([, label]) => label === focus);
    return {
      key: "phrase:" + focus, grammarId: undefined, focus, title: focus,
      scenarios: pairs.map(([id]) => id), examples: pairs.map(([, , example]) => example),
    };
  }),
];

const historyWindow = 10;
const recurring = 2;
const independentGoal = 2;

const statuses = {
  independent: "Used without a cue",
  prompted: "Used after your partner",
  corrected: "Suggested correction",
  unobserved: "No example recorded",
};

type Observation = {
  session: Practice;
  selected: boolean;
  outcome: Outcome | undefined;
};

function observations(sessions: Practice[], grammarId?: string, focus?: string) {
  const result: Observation[] = [];
  for (const session of sessions) {
    const selected = grammarId ? session.grammarId === grammarId : session.focus === focus;
    const matches = grammarId
      ? session.grammar?.filter(g => g.id === grammarId).map(g => g.outcome)
      : session.evidence?.filter(e => e.label === focus).map(e =>
        e.kind === "echo" ? "prompted" : e.kind === "uncued" ? "independent" : "corrected");
    const outcome = (["independent", "prompted", "corrected"] as const).find(kind => matches?.includes(kind));
    if (selected || outcome) result.push({ session, selected, outcome });
  }
  return result;
}

function priority(recent: Observation[], grammar: boolean, transfer: boolean) {
  const observed = recent.filter(item => item.outcome);
  const successful = observed.slice(0, independentGoal).filter(item => item.outcome === "independent");
  const assisted = observed.filter(item => item.outcome !== "independent");
  const selected = recent.some(item => item.selected);

  if (successful.length === independentGoal) {
    if (!grammar && transfer && !selected && !assisted.length) {
      return { rank: 3, reason: "You used this without a cue in two conversations. Try it somewhere new." };
    }
    return { reason: "You used this without a cue in two conversations." };
  }
  if (selected) {
    return { rank: 0, reason: "You chose this focus recently. Try it again in conversation." };
  }
  if (assisted.length >= recurring) {
    const corrections = assisted.filter(item => item.outcome === "corrected").length;
    const reason = corrections === assisted.length
      ? "Your reports suggested a correction in " + corrections + " conversations."
      : corrections === 0
        ? "You used this after your partner in " + assisted.length + " conversations. Try it on your own."
        : "You’ve had both a cue and a suggested correction across " + assisted.length + " conversations.";
    return { rank: grammar ? 1 : 2, reason };
  }
  return { reason: "Revisit your earlier conversations." };
}

const recallReasons = {
  unused: "You chose this expression but didn’t use it. Look for an opening this time.",
  corrected: "Your last use had a suggested correction. Try the expression again.",
  prompted: "Your partner said this first. Try using it on your own.",
  independent: "You used this without a cue. Try it again in another conversation.",
};

function manualSequences(retained: Practice[], comparable: Practice[], dismissed: string[]) {
  const groups = new Map<string, { session: Practice; result: RecallResult }[]>();
  for (const session of retained) {
    for (const result of session.recall ?? []) {
      if (result.label === session.focus) continue; // Already covered by the curated phrase.
      const group = groups.get(result.id) ?? [];
      group.push({ session, result });
      groups.set(result.id, group);
    }
  }
  return Array.from(groups, ([id, history]) => {
    const recent = history.filter(item => comparable.includes(item.session));
    const { session, result } = recent[0] ?? history[0]!;
    const key = "recall:" + createHash("sha256").update(id).digest("hex");
    const open = session.scenario.startsWith("open-") ? session.open : undefined;
    const sequence: Sequence = {
      key, title: result.label, manualTarget: result.label,
      reason: recallReasons[result.outcome],
      example: result.evidence.find(e => e.outcome === "independent")?.said ?? "",
      choices: [{ unitId: session.unit, scenarioId: session.scenario, title: session.title, open }],
      entries: history.map(({ session: { id, day, title }, result: { outcome } }) => ({
        id, day, title, status: outcome === "unused" ? "Not used" : statuses[outcome],
      })),
    };
    const mastered = recent.length >= independentGoal &&
      recent.slice(0, independentGoal).every(item => item.result.outcome === "independent");
    return {
      sequence, order: retained.indexOf(session), count: recent.length,
      rank: !recent.length || mastered || dismissed.includes(key) ? undefined
        : result.outcome === "independent" ? 3 : 0,
    };
  });
}

// The activity feed is already newest first, including conversations on the same day.
export function followUp(sessions: Practice[], units: CurriculumUnit[], dismissed: string[] = []) {
  const situations = practiceChoices(units);
  const levels = new Map(situations.map(item => [item.unitId, item.level]));
  const seen = new Set<string>();
  const retained = sessions.filter(session => {
    if (!session.hasReport || session.hasTrustedTurns === false || seen.has(session.id)) return false;
    seen.add(session.id);
    return true;
  });
  for (const session of retained) if (session.level) levels.set(session.unit, session.level);
  const level = retained.map(session => levels.get(session.unit)).find(Boolean);
  const comparable = retained.filter(session => levels.get(session.unit) === level).slice(0, historyWindow);
  const ranked = topics.flatMap(({ key, grammarId, focus, title, scenarios, examples }) => {
    const history = observations(retained, grammarId, focus);
    const latest = history[0];
    if (!latest || (history.length < recurring && !latest.selected)) return [];
    const recent = history.filter(item => comparable.includes(item.session));
    const previous = recent[0]?.session ?? latest.session;
    const pool = situations.filter(item => item.level === levels.get(previous.unit));
    const tried = new Set(history.map(item => item.session.scenario));
    const preference = (id: string) => id === previous.scenario ? 2 : Number(tried.has(id));
    const choices = pool.filter(item => scenarios.includes(item.scenarioId)).sort((a, b) => preference(a.scenarioId) - preference(b.scenarioId));
    const first = choices[0];
    const transfer = !!first && !tried.has(first.scenarioId);
    const { rank, reason } = priority(recent, !!grammarId, transfer);
    const sequence: Sequence = {
      key, grammarId, focus, title, reason, choices,
      example: examples[first ? scenarios.indexOf(first.scenarioId) : 0] ?? examples[0] ?? "",
      entries: history.map(({ session: { id, day, title }, outcome }) => ({
        id, day, title, status: statuses[outcome ?? "unobserved"],
      })),
    };
    return [{
      sequence,
      rank: first && !dismissed.includes(key) ? rank : undefined,
      order: retained.indexOf(previous),
      count: recent.length,
    }];
  }).concat(manualSequences(retained, comparable, dismissed)).sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || a.order - b.order || b.count - a.count);

  return {
    next: ranked.find(item => item.rank !== undefined)?.sequence,
    sequences: ranked.map(item => item.sequence),
  };
}
