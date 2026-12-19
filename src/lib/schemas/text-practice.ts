import { Speaking } from "./speaking";
import { z } from "zod";
import { ManualTargets, validSelection, selectionError } from "./manual-targets";
import { NewSetup } from "./open-practice";
import { GrammarId } from "./session";

const selection = {
  manualTargets: ManualTargets.optional(),
  followUpKey: z.string().min(1).max(120).optional(),
};

export const StartPractice = z.strictObject({
  ...selection,
  partnerFirst: z.boolean().optional(),
  grammarId: GrammarId.optional(),
  focus: z.string().min(1).max(100).optional(),
  unitId: z.string().min(1).max(100),
  scenarioId: z.string().min(1).max(100),
}).or(z.strictObject({ ...selection, open: NewSetup }))
  .refine(validSelection, selectionError);

const MessageText = z.string().max(2_000).refine((value) => value.trim().length > 0);

export const SubmitTurn = z.object({
  requestId: z.uuid(),
  text: MessageText,
  speaking: Speaking.optional(),
});
export type SubmitTurn = z.infer<typeof SubmitTurn>;
