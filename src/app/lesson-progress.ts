import type { CurriculumUnit } from "../lib/schemas/unit";

type Attempt = { unit: string; scenario: string };
type Choice = { unitId: string; id: string; title: string };

// Activity is ordered by completion, newest first, including same-day repeats.
export function scenarioProgress(choices: Choice[], history: Attempt[]) {
  const scenarios = choices.map(choice => {
    const matches = (item: Attempt) => item.unit === choice.unitId && item.scenario === choice.id;
    return { ...choice, count: history.filter(matches).length, last: history.findIndex(matches) };
  });
  const next = scenarios.find(item => !item.count) ?? scenarios.reduce((a,b) => a.last > b.last ? a : b);
  return { scenarios, next, tried: scenarios.some(item => item.count) };
}

export function lessonProgress(unit: Pick<CurriculumUnit, "id" | "scenarios">, history: Attempt[]) {
  return scenarioProgress(unit.scenarios.map(({ id, title }) => ({ id, title, unitId: unit.id })), history);
}
