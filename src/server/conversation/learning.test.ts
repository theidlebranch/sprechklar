import { test, expect } from "vitest";
import { Feedback } from "../../lib/schemas/feedback";
import { readLearning } from "./learning";

test("advanced patterns require a real quote and generic titles, echoes are prompted", () => {
  const item = {
    turnIndex: 1,
    category: "Modality",
    pattern: "Indirect speech with Konjunktiv I",
    said: "er sei krank",
    outcome: "independent",
  };
  const reply = JSON.stringify({
    learning: [item, { ...item, said: "er hätte" }, { ...item, pattern: "Sarah in Berlin" }],
  });
  const turns = [
    { index: 0, speaker: "partner" as const, text: "Er sagt, er sei krank." },
    { index: 1, speaker: "learner" as const, text: "Sie sagt, er sei krank." },
  ];
  const memory = readLearning(reply, turns, { strength: null, focus: null, mistakes: [] }, Feedback.parse({}));
  expect(memory.incomplete).toBe(true);
  expect(memory.result).toEqual([{ ...item, outcome: "prompted", correctionKey: null }]);
});

test("writing polish and ungrounded successes do not enter speaking memory", () => {
  const item = {turnIndex:0,said:"berlin",category:"Vocabulary",pattern:"Word choice",outcome:"mistake"};
  const reply = JSON.stringify({learning:[item,{...item,outcome:"independent",said:"Hamburg"}]});
  const turns = [{index:0,speaker:"learner" as const,text:"berlin"}];
  const analysis = {strength:null,focus:null,mistakes:[{...item,better:"Berlin",writingOnly:true,explanation:"Capitalise the name."}]};
  expect(readLearning(reply, turns, analysis, Feedback.parse({})).result).toEqual([]);
});
