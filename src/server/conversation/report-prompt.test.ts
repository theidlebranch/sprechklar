import {expect, test} from "vitest";
import {reportMessages} from "./report-prompt";
import {reportTranscript} from "./report";
import {memoryChoices} from "./learning";
import {readCurriculum} from "../curriculum";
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
