import { grammarTopics, memoryTitle, memoryTopic } from "../../lib/grammar";
import { test, expect } from "vitest";
import { Feedback } from "../../lib/schemas/feedback";
import { correctionKey, memoryChoices, readLearning } from "./learning";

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

test("uses catalogue references, isolates malformed entries and recovers verified grammar", () => {
  const quote = {turnIndex: 0, said: "Ich spreche Deutsch", outcome: "independent" as const};
  const turns = [{index: 0, speaker: "learner" as const, text: quote.said}];
  const analysis = {strength: null, focus: null, mistakes: [], grammar: [{...quote, id: "A1-01"}]};
  const known = [{category: "Word order", pattern: "Verb position"}];
  const memory = readLearning(JSON.stringify({learning: [{...quote, patternId: 0}, {...quote, patternId: 99}]}),
    turns, analysis, Feedback.parse({}), known);
  expect(memory.result).toContainEqual({...quote, ...known[0], correctionKey: null});
  expect(memory.incomplete).toBe(true);
  const recovered = readLearning("{}", turns, analysis, Feedback.parse({}));
  expect(recovered.result).toHaveLength(1);
  expect(recovered.incomplete).toBe(true);
});

test("a first report can save a verified correction even when learning is missing", () => {
  const choices = memoryChoices([]);
  const patternId = choices.findIndex(item => item.pattern === "Present tense");
  const correction = { turnIndex: 0, said: "Ich gehen", better: "Ich gehe", explanation: "Use gehe." };
  const reply = JSON.stringify({mistakes: [{...correction, patternId}]});
  const turns = [{index: 0, speaker: "learner" as const, text: correction.said}];
  const analysis = {strength: null, focus: null, mistakes: [correction]};
  const read = (mistakes: typeof analysis.mistakes) => readLearning(reply, turns, {...analysis, mistakes}, Feedback.parse({}), choices);
  expect(read([correction]).result).toMatchObject([{pattern: "Present tense", outcome: "mistake"}]);
  expect(read([]).result).toEqual([]);
  expect(read([{...correction, better: "Wir gehen"}]).result).toEqual([]);
});

test("every reviewed skill maps back to its own practice, including repeated headings", () => {
  for (const topic of grammarTopics.filter(item => item.practice)) {
    expect(memoryTopic(memoryTitle(topic))?.id).toBe(topic.id);
  }
  expect(memoryTopic("Pronouns")).toBeUndefined();
});

test("accepts copied catalogue titles and decimal IDs without trusting generated category names", () => {
  const choices = memoryChoices([]);
  const quote = {turnIndex: 0, said: "mit meinem Bruder", outcome: "independent"};
  const id = choices.findIndex(item => item.pattern === "Dative basics");
  for (const reference of [{patternId: String(id)}, {pattern:"Dative basics", category:"Private label"}]) {
    const reply = JSON.stringify({learning:[{...quote, ...reference}]});
    const result = readLearning(reply, [{index:0, speaker:"learner", text:quote.said}],
      {mistakes:[], strength:null, focus:null}, Feedback.parse({}), choices);
    expect(result.incomplete).toBe(false);
    expect(result.result).toMatchObject([{pattern:"Dative basics", category:choices[id]!.category}]);
  }
});

test("two fixes for one sentence retain distinct keys even when repeated in learning", () => {
  const quote = {turnIndex: 0, said: "Ich gehen mit mein Bruder", explanation: "Check the ending."};
  const mistakes = [
    {...quote, better: "Ich gehe mit mein Bruder", patternId: 0},
    {...quote, better: "Ich gehen mit meinem Bruder", patternId: 1},
  ];
  const choices = [{category: "Verbs", pattern: "Present tense"}, {category: "Cases", pattern: "Dative basics"}];
  const learning = mistakes.map(m => ({...m, outcome:"mistake"}));
  const reply = JSON.stringify({mistakes: [...mistakes, mistakes[0]], learning});
  const turns = [{index: 0, speaker: "learner" as const, text: quote.said}];
  const analysis = {strength: null, focus: null, mistakes};
  const memory = readLearning(reply, turns, analysis, Feedback.parse({}), choices);
  expect(memory.incomplete).toBe(false);
  expect(memory.result.map(row => row.correctionKey)).toEqual(mistakes.map(correctionKey));
  const dismissed = readLearning(reply, turns, analysis, Feedback.parse({dismissed:[mistakes[0]]}), choices);
  expect(dismissed.result.map(row => row.correctionKey)).toEqual([correctionKey(mistakes[1]!)]);
});

test("unclassified spoken corrections are counted after merging, excluding writing edits and dismissals", () => {
  const change = {turnIndex: 0, said: "Ich gehen", better: "Ich gehe", explanation: "Use gehe."};
  const turns = [{index: 0, speaker: "learner" as const, text: change.said}];
  const mistakes = [change, {...change, better:"Ich gehen."}, {...change, writingOnly:true, better:"Ich gehe!"}];
  const analysis = {strength: null, focus:null, mistakes};
  const reply = JSON.stringify({learning: [], mistakes});
  const memory = readLearning(reply, turns, analysis, Feedback.parse({}));
  expect(memory).toMatchObject({result: [], incomplete: true, issues: {unclassifiedCorrection: 1}});
  expect(readLearning(reply, turns, analysis, Feedback.parse({dismissed: [change]})).incomplete).toBe(false);
});

test("spoken skills accept reviewed references and distinguish absent labels from unsafe ones", () => {
  const choices = memoryChoices([]);
  const id = choices.findIndex(item => item.pattern === "Collocations");
  const quote = {turnIndex: 0, said: "eine Frage stellen", outcome: "independent"};
  const read = (items: unknown[]) => readLearning(JSON.stringify({learning: items}),
    [{index: 0, speaker: "learner", text: quote.said}], {strength:null, focus:null, mistakes:[]},
    Feedback.parse({}), choices);
  expect(read([{...quote, patternId:id}])).toMatchObject({
    incomplete: false, result: [{category:"Vocabulary", pattern:"Collocations"}],
  });
  expect(read([{...quote, patternId:null, pattern:"collocations", category:null}]).incomplete).toBe(false);
  expect(read([{...quote, patternId:null, pattern:null}, {...quote, category:"Vocabulary", pattern:"Sarah in Berlin"}]))
    .toMatchObject({result:[], issues:{missingLabel:1, invalidLabel:1}});
});
