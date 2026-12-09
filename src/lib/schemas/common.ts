import { z } from "zod";

export const Level = z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]);
export type Level = z.infer<typeof Level>;

/** ISO 8601 timestamp such as 2026-12-08T11:30:00.000Z */
export const IsoTimestamp = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/, "expected an ISO 8601 timestamp");

/** ISO date such as 2026-12-05 */
export const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected an ISO date (YYYY-MM-DD)");

export const Limits = z.object({
  /** Longest allowed sentence, counted in words. */
  maxSentenceWords: z.number().int().min(3).max(40),
  /** How many words outside the known set a single reply may contain. */
  unknownWordBudget: z.number().int().min(0).max(10),
});
export type Limits = z.infer<typeof Limits>;
