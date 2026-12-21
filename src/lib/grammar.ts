import type { CurriculumUnit } from "./schemas/unit";
import { z } from "zod";
import topics from "./grammar-topics.json";

const text = z.string().trim().min(1);
const Topic = z.strictObject({
  id: z.string().regex(/^(A1|A2|B1)-\d{2}$/),
  level: z.enum(["A1", "A2", "B1"]),
  title: text,
  german: text,
  group: text,
  objective: text,
  example: text,
  drill: text,
  sourceNote: text.optional(),
  // Only reviewed mappings can start a conversation. A topic can cover more
  // than the specific point that its current scenarios let the learner use.
  practice: z.strictObject({
    point: text,
    rule: text,
    examples: z.array(text).min(2),
    scenarios: z.array(text).min(1),
    situations: z.array(text.max(120)).optional(),
  }).optional(),
}).refine(topic => topic.id.startsWith(topic.level), {
  message: "Grammar topic ID must match its level",
  path: ["id"],
});

export type GrammarTopic = z.infer<typeof Topic>;

export const grammarTopics = z.array(Topic).refine(
  rows => new Set(rows.map(topic => topic.id)).size === rows.length,
  "Grammar topic IDs must be unique",
).parse(topics);

export function grammarTopic(id: string | undefined): GrammarTopic | undefined {
  return grammarTopics.find(topic => topic.id === id);
}

// Open topics share the same picker as lessons but never enter the daily rotation.
export const openSituations = grammarTopics.flatMap(({ id, level, practice }) =>
  practice?.situations?.map((title, index) => {
    const scenarioId = practice.scenarios[index];
    if (!scenarioId || practice.situations?.length !== practice.scenarios.length) {
      throw new Error(`Invalid conversation mapping for ${id}`);
    }
    return { grammarId: id, level, unitId: "open-" + level.toLowerCase(), scenarioId, title };
  }) ?? []);

export function practiceChoices(units: CurriculumUnit[]) {
  return [
    ...units.flatMap(unit => unit.scenarios.map(scenario => ({
      unitId: unit.id, level: unit.level, scenarioId: scenario.id, title: scenario.title,
    }))),
    ...openSituations,
  ];
}

// A shared heading can cover different skills at different levels. Keep historic
// ambiguous labels readable without guessing which lesson produced them.
const ambiguousTitles = new Set(grammarTopics.filter(t =>
  grammarTopics.some(other => other.id !== t.id && other.title === t.title)).map(t => t.title));

export function memoryTitle(topic: GrammarTopic) {
  return ambiguousTitles.has(topic.title) && topic.practice ? topic.practice.point : topic.title;
}

export function memoryTopic(title: string) {
  const normalize = (value: string) => value.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const name = normalize(title);
  const exact = grammarTopics.filter(item => item.practice && normalize(memoryTitle(item)) === name);
  if (exact.length === 1) return exact[0];
  const matches = grammarTopics.filter(item => item.practice &&
    [item.title, item.german, item.practice.point].some(label => normalize(label) === name ||
      (label === "Dative basics" && /^(the )?(dative|dativ)( case)?$/.test(name))));
  return matches.length === 1 ? matches[0] : undefined;
}
