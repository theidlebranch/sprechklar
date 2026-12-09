import { z } from "zod";
import { IsoDate, Level } from "./common";

export const VocabCard = z.object({
  source: z.enum(["anki", "mochi", "file"]),
  externalId: z.string().min(1),
  /** Includes the article for nouns, for example "die Rechnung". */
  lemma: z.string().min(1),
  /** Normalised (lowercase, NFC) word forms used for matching. Generated once at import. */
  forms: z.array(z.string().min(1)).min(1),
  translation: z.string(),
  level: Level.optional(),
  theme: z.string().optional(),
  dueToday: z.boolean(),
  /** Our own counters. These never change Anki review dates. */
  usedInApp: z.object({
    correct: z.number().int().min(0),
    missed: z.number().int().min(0),
    lastSeen: IsoDate.nullable(),
  }),
});
export type VocabCard = z.infer<typeof VocabCard>;
