import type { CurriculumUnit } from "../lib/schemas/unit";

// Activity is ordered by completion, newest first, including same-day repeats.
export function lessonProgress(unit: Pick<CurriculumUnit, "id" | "scenarios">,
  history: { unit: string; scenario: string }[]) {
  const attempts = history.filter(item => item.unit === unit.id);
  const scenarios = unit.scenarios.map(({ id, title }) => ({
    id, title, count: attempts.filter(item => item.scenario === id).length,
    last: attempts.findIndex(item => item.scenario === id),
  }));
  const next = scenarios.find(item => !item.count) ?? scenarios.reduce((a,b) => a.last > b.last ? a : b);
  return { scenarios, next, tried: scenarios.some(item => item.count) };
}
