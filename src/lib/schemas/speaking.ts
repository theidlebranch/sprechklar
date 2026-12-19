import { z } from "zod";

const maxTakes = 100;
const maxRawCharacters = 10_000;
const timestamp = z.iso.datetime({ precision: 3 });
export const duration = z.int().min(0).max(2_147_483_647);
const take = z.strictObject({
  text: z.string().min(1).max(2000),
  start: timestamp.nullable(),
  end: timestamp,
  confidence: z.number().min(0).max(1).nullable(),
}).refine(t => !t.start || t.start <= t.end, "Recognition ended before it started");
export type Take = z.infer<typeof take>;

export const Speaking = z.strictObject({
  takes: z.array(take).max(maxTakes),
  firstTypedAt: timestamp.nullable(),
  typingMs: duration,
  partnerTtsEndedAt: timestamp.nullable(),
  hintTierUsed: z.int().min(0).max(3),
}).refine(data => data.takes.length > 0 || data.firstTypedAt !== null, "Missing input activity")
  .refine(data => data.takes.reduce((n, t) => n + t.text.length, 0) <= maxRawCharacters, "Too much dictation in one message");
export type Speaking = z.infer<typeof Speaking>;
