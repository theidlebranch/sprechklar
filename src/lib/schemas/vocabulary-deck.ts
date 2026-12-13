import { z } from "zod";

export const deckSchema = z.object({
  source: z.string().trim().min(1),
  entries: z.array(z.object({
    id: z.string().min(1),
    label: z.string().trim().min(1),
    meaning: z.string(),
    topic: z.string(),
    notes: z.string(),
  })).min(1).refine(rows => new Set(rows.map(row => row.id)).size === rows.length, "Duplicate Anki note ID"),
});
export type VocabularyDeck = z.infer<typeof deckSchema>;
