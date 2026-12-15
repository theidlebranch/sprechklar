import Link from "next/link";
import type { Sequence } from "../lib/follow-up";
import { grammarTopics } from "../lib/grammar";
import type { CurriculumUnit } from "../lib/schemas/unit";
import { PracticeDraftForm } from "./practice-draft-form";

export function PracticeDraft({ sequence, units }: { sequence: Sequence; units: CurriculumUnit[] }) {
  const { key, grammarId, focus, reason, choices } = sequence;
  const first = choices[0];
  const level = units.find(unit => unit.id === first?.unitId)?.level;
  if (!level || !first) {
    return <p role="status">This practice is no longer available. <Link href="/">Back to today’s suggestion</Link></p>;
  }

  // Put the suggested situations first. Clearing the focus opens the rest of the level.
  const others = units.filter(unit => unit.level === level).flatMap(unit => unit.scenarios
    .filter(scenario => !choices.some(choice => choice.unitId === unit.id && choice.scenarioId === scenario.id))
    .map(({ id, title }) => ({ unitId: unit.id, scenarioId: id, title })));
  const grammar = grammarTopics.flatMap(({ id, level: topicLevel, practice }) =>
    topicLevel === level && practice ? [{ id, ...practice }] : []);

  return <PracticeDraftForm key={key} initial={first} situations={[...choices, ...others]}
    level={level} grammar={grammar} suggestion={{ key, grammarId, focus, reason }} />;
}
