import Link from "next/link";
import type { Sequence } from "../lib/follow-up";
import { grammarTopics, practiceChoices } from "../lib/grammar";
import type { CurriculumUnit } from "../lib/schemas/unit";
import { PracticeDraftForm } from "./practice-draft-form";

export function PracticeDraft({ sequence, units }: { sequence: Sequence; units: CurriculumUnit[] }) {
  const { key, grammarId, focus, manualTarget, reason, choices } = sequence;
  const first = choices[0];
  const situations = practiceChoices(units);
  const level = first?.open?.level ?? situations.find(item => item.unitId === first?.unitId)?.level;
  if (!level || !first) {
    return <p role="status">This practice is no longer available. <Link href="/">Back to today’s suggestion</Link></p>;
  }

  // Put the suggested situations first. Clearing the focus opens the rest of the level.
  const others = situations.filter(item => item.level === level &&
    !choices.some(choice => choice.unitId === item.unitId && choice.scenarioId === item.scenarioId));
  const grammar = grammarTopics.flatMap(({ id, level: topicLevel, practice }) =>
    topicLevel === level && practice ? [{ id, ...practice }] : []);

  return <PracticeDraftForm key={key} initial={first} situations={[...choices, ...others]}
    level={level} grammar={grammar} suggestion={{ key, grammarId, focus, manualTarget, reason }} />;
}
