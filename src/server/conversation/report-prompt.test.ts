import {expect, test} from "vitest";
import {reportMessages} from "./report-prompt";
import {reportTranscript} from "./report";
import {memoryChoices} from "./learning";
import {readCurriculum} from "../curriculum";
import {practicePlan} from "./goals";
import {buildSession} from "./engine";

test("report classification uses submitted dialogue and learner-specific revisit flags", async () => {
  const spec = buildSession({...await readCurriculum(), scenarioId:"order-coffee", unitId:"a1-u09-food",
    now:new Date(), id:"example"})!;
  const rows = [
    {index:0,speaker:"learner" as const,text:"Ich möchte Tee.",rawSttText:"private recognition"},
    {index:1,speaker:"partner" as const,text:"Und sonst?"},
    {index:2,speaker:"learner" as const,text:"disputed wording",disputed:true},
  ];
  const choices = memoryChoices([{pattern:"Dative basics", category:"Cases", revisit:true}]);
  const messages = reportMessages(spec,reportTranscript(rows),choices);
  expect(messages[0]?.content).toContain("Copy said verbatim");
  expect(messages[1]?.content).toContain('"revisit":true');
  expect(messages[1]?.content).toContain("Ich möchte Tee.");
  expect(messages[1]?.content).not.toContain("private recognition");
  expect(messages[1]?.content).not.toContain("disputed wording");
  expect(messages[1]?.content).not.toContain("rawSttText");
});

test("A1 reports use the actual visit without private instructions or conflicting chapter objectives", async () => {
  const plan = practicePlan("new-colleague", 1);
  const spec = buildSession({...await readCurriculum(), scenarioId: "new-colleague", unitId: "a1-u01-introductions",
    now: new Date(), id: "intro", plan: {...plan, previous: []}})!;
  const context = reportMessages(spec, [], [])[1]!.content;
  expect(context).toContain(plan.scene!.setting);
  expect(context).toContain(plan.scene!.setup);
  expect(context).toContain(plan.goals[0]);
  expect(context).not.toContain(plan.scene!.direction);
  expect(context).not.toContain(spec.lesson.goal);
});
