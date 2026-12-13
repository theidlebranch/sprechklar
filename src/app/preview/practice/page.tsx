import { PracticeRoom } from "../../../components/practice/practice-room";
import { loadCurriculum } from "../../../server/curriculum";
import { SampleConversation } from "./sample-conversation";

export default async function PracticePreview() {
  const unit = (await loadCurriculum()).find(item => item.id === "a1-u09-food");
  const scenario = unit?.scenarios.find(item => item.id === "order-coffee");
  if (!unit || !scenario) throw new Error("The coffee and cake preview lesson is missing.");

  return (
    <PracticeRoom unit={unit.id} preview lesson={{
      level: unit.level, title: unit.title, goal: unit.canDo, grammarNote: unit.grammar[0],
      scenarioTitle: scenario.title, task: scenario.task,
      learnerRole: scenario.learnerRole, partnerRole: scenario.partnerRole,
    }}>
      <SampleConversation />
    </PracticeRoom>
  );
}
