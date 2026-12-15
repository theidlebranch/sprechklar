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
