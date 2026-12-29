"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { resolveLearnerId } from "../../server/access";
import { usingDatabase } from "../../server/db/client";
import { rejectExample } from "../../server/memory-v1/boundaries";

export async function rejectEvidence(input: { id: string; kind: "grammar" | "word" }) {
  const { id, kind } = z.strictObject({ id: z.uuid(), kind: z.enum(["grammar", "word"]) }).parse(input);
  const learner = await resolveLearnerId();
  await usingDatabase(db => db.transaction(tx => rejectExample(tx, learner, id, kind)));
  revalidatePath("/memory");
}
