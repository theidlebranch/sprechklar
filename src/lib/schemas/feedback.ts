import { z } from "zod";
import { SkillId } from "../memory-v1/skills";
import { SubmitTurn } from "./text-practice";

const revision = z.int().nonnegative();
const turnIndex = z.int().nonnegative();
const phrase = z.string().min(1);
const identity = { said: phrase, better: phrase };
const Dismissal = z.object({ turnIndex, ...identity });
const detail = phrase.trim().min(1).max(500);
export const Correction = z.object({ turnIndex, said: detail, better: detail, explanation: detail,
  writingOnly: z.boolean().optional(),
  memory: z.union([SkillId, z.literal("word")]).nullable().optional(),
  // Read previously accepted corrections. New rechecks only select fixed IDs.
  lesson: z.object({category: detail, pattern: detail}).optional(),
});
export type Correction = z.infer<typeof Correction>;

export const Feedback = z.object({
  memoryEligible: z.array(z.hash("sha256")).optional(),
  rejectedMemory: z.array(z.hash("sha256")).optional(),
  edited: z.array(turnIndex).default([]),
  dismissed: z.array(Dismissal).default([]),
  accepted: z.array(Correction).default([]),
  suggestion: Correction.nullable().optional(),
  checked: turnIndex.optional(),
});
export type Feedback = z.infer<typeof Feedback>;

const turn = { revision, turnIndex };
export const FeedbackAction = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("deleteTranscript"), revision }),
  z.strictObject({ action: z.literal("deleteSession"), revision }),
  z.strictObject({ action: z.literal("dispute"), ...turn }),
  z.strictObject({ action: z.literal("edit"), ...turn, text: SubmitTurn.shape.text }),
  z.strictObject({ action: z.literal("dismiss"), ...turn, ...identity }),
  z.strictObject({ action: z.literal("recheck"), ...turn, said: phrase.optional(), better: phrase.optional() })
    .refine(input => !!input.said === !!input.better),
  z.strictObject({ action: z.literal("accept"), ...turn }),
  z.strictObject({ action: z.literal("reject"), ...turn }),
]);
export type FeedbackAction = z.infer<typeof FeedbackAction>;
