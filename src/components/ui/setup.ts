import { z } from "zod";
import { tokens } from "../../lib/essentials";
import { ManualTargets, wordLimit } from "../../lib/schemas/manual-targets";

export { wordLimit };
export const wordKey = (word: string) => tokens(word).join(" ");
export const setupSchema = z.strictObject({
  manualTargets: z.array(ManualTargets.element).max(wordLimit)
    .refine(words => new Set(words.map(wordKey)).size === words.length, "That word is already selected."),
  saveToMyWords: z.boolean(),
  grammarId: z.string().min(1).optional(),
  partnerFirst: z.boolean(),
});
export type SessionSetup = z.infer<typeof setupSchema>;
export const initialSetup: SessionSetup = { manualTargets: [], saveToMyWords: true, partnerFirst: false };

export function setupKey(userId: string, scenarioId: string) {
  return "sprechklar:setup:" + JSON.stringify([userId, scenarioId]);
}
