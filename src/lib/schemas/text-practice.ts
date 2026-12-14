import { z } from "zod";
import { GrammarId } from "./session";

export const StartPractice = z.object({
  grammarId: GrammarId.optional(),
  focus: z.string().min(1).max(100).optional(),
  unitId: z.string().min(1).max(100),
  scenarioId: z.string().min(1).max(100),
});

const MessageText = z.string().max(2_000).refine((value) => value.trim().length > 0);

export const SubmitTurn = z.object({
  requestId: z.uuid(),
  text: MessageText,
});
export type SubmitTurn = z.infer<typeof SubmitTurn>;
