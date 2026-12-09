import { z } from "zod";
import { MistakeCategory } from "./session";

export const Mistake = z.object({
  sessionId: z.string().min(1),
  turnIndex: z.number().int().min(0),
  said: z.string().min(1),
  better: z.string().min(1),
  category: MistakeCategory,
  explanation: z.string().min(1),
  /** The word the mistake is about, when there is one. */
  lemma: z.string().nullable(),
  /** hint = created live, analysis = created after the session, merged = both agreed. */
  origin: z.enum(["hint", "analysis", "merged"]),
  /** Filled once the mistake became an Anki card, so it is never added twice. */
  ankiNoteId: z.number().int().nullable(),
});
export type Mistake = z.infer<typeof Mistake>;
