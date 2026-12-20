import { expect, test } from "vitest";
import { grammarTopics } from "../../lib/grammar";
import { parseAnalysis, reportMetrics } from "./report";

const turns = [
  { index: 0, speaker: "learner", text: "Ich gehe. Ich heiße Susi." },
  { index: 1, speaker: "partner", text: "Guten Tag!" },
] as const;

test("counts only learner text", () => {
  expect(reportMetrics([...turns])).toEqual({ version: 1, learnerTurns: 1, sentences: 2, distinctWords: 4 });
});

test("rejects malformed analysis and discards invented or misattributed evidence", () => {
  expect(parseAnalysis("invalid", [...turns])).toBeNull();
  const valid = { turnIndex: 0, said: "Ich gehe", explanation: "Use a destination here.", better: "Ich gehe nach Hause." };
  expect(parseAnalysis(JSON.stringify({
    mistakes: [valid, { ...valid, said: "Invented" }, { ...valid, turnIndex: 1, said: "Guten Tag!" }],
    strength: { ...valid, turnIndex: 1 }, focus: null,
  }), [...turns])).toEqual({ mistakes: [valid], strength: null, focus: null });
});

test("uses sent wording and punctuation for counts and every feedback quote", () => {
  const edited = [{ ...turns[0], text: "Guten Tag! Ich heiße Anna. Und du?" }];
  expect(reportMetrics(edited)).toMatchObject({ learnerTurns: 1, sentences: 3, distinctWords: 7 });
  const sent = { turnIndex: 0, said: "Ich heiße Anna.", explanation: "Clear introduction." };
  const recognition = { ...sent, said: "ich reise anna" };
  expect(parseAnalysis(JSON.stringify({
    mistakes: [{ ...recognition, better: "Ich heiße Anna." }], strength: sent, focus: recognition,
  }), edited)).toEqual({ mistakes: [], strength: sent, focus: null });
});

test("every reviewed practice example can support a grammar observation", () => {
  for (const { id, level, practice } of grammarTopics) {
    for (const said of practice?.examples ?? []) {
      const grammar = [{ id, turnIndex: 0, said, outcome: "independent" }];
      const reply = JSON.stringify({ grammar, mistakes: [], strength: null, focus: null });
      expect(parseAnalysis(reply, [{ ...turns[0], text: said }], level)?.grammar, said).toEqual(grammar);
    }
  }
});

test("grammar observations need a supported point and submitted evidence of the form", () => {
  const observation = { id: "A1-07", turnIndex: 0, said: "Gibt es hier einen Park?", outcome: "independent" };
  const dialogue = [{ ...turns[0], text: observation.said + " Guten Tag!" }, turns[1]];
  const reply = JSON.stringify({ mistakes: [], strength: null, focus: null, grammar: [
    { ...observation, id: "A1-12" }, { ...observation, id: "A1-99" },
    { ...observation, turnIndex: 1 }, { ...observation, said: "Es gibt einen Baum." },
    { ...observation, said: "Guten Tag!" }, { ...observation, outcome: "corrected" }, observation,
  ] });
  expect(parseAnalysis(reply, dialogue, "A1")?.grammar).toEqual([observation]);
  expect(parseAnalysis(reply, dialogue, "A2")?.grammar).toEqual([]);
});

test("grammar corrections require a matching mistake and cannot also be successes", () => {
  const item = { id: "A1-07", turnIndex: 0, said: "ein Park", outcome: "corrected" };
  const text = "Gibt es hier ein Park?";
  const grammar = (better: string) => parseAnalysis(JSON.stringify({
    strength: null, focus: null, mistakes: [{ ...item, better, explanation: "Use the accusative." }],
    grammar: [item, { ...item, said: text, outcome: "independent" }],
  }), [{ ...turns[0], text }], "A1")?.grammar;
  expect(grammar("einen Park")).toEqual([item]);
  expect(grammar("ein Park!")).toEqual([]);
  expect(grammar("ein Haus")).toEqual([]);
});

test("a partner echo counts as prompted and a later independent use wins once", () => {
  const item = { id: "A1-12", turnIndex: 1, said: "Ich kann tanzen.", outcome: "independent" };
  const later = { ...item, turnIndex: 3, said: "Ich kann singen." };
  const travel = { ...later, id: "A1-13", said: "Wann fährt der Zug ab?" };
  const reply = JSON.stringify({ mistakes: [], strength: null, focus: null, grammar: [item, later, travel, later] });
  const dialogue = [
    { ...turns[1], index: 0, text: "Ich kann tanzen!" },
    { ...turns[0], index: 1, text: item.said },
    { ...turns[1], index: 2, text: "Was noch?" },
    { ...turns[0], index: 3, text: later.said + " " + travel.said },
  ];
  expect(parseAnalysis(reply, dialogue.slice(0, 2), "A1")?.grammar).toEqual([{ ...item, outcome: "prompted" }]);
  expect(parseAnalysis(reply, dialogue, "A1")?.grammar).toEqual([later, travel]);
});

test("credits only known abilities quoted from retained learner submissions", () => {
  const valid = {id:"introduce",turnIndex:0,said:"Ich heiße Susi"};
  const reply = JSON.stringify({mistakes:[],strength:null,focus:null,abilities:[
    valid, {...valid,id:"unknown"}, {...valid,said:"Invented"}, {...valid,turnIndex:1,said:"Guten Tag!"},
  ]});
  expect(parseAnalysis(reply,[...turns])?.abilities).toEqual([valid]);
  expect(parseAnalysis(reply,[{...turns[0],disputed:true}])?.abilities).toEqual([]);
});
