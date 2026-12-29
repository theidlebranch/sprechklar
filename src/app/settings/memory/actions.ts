"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { resolveLearnerId } from "../../../server/access";
import { SkillId } from "../../../lib/memory-v1/skills";
import { usingDatabase } from "../../../server/db/client";
import { forgetAll, forgetSkill } from "../../../server/memory-v1/boundaries";

export async function forget(input: string) {
  const target = z.union([SkillId, z.literal("all")]).parse(input);
  const learner = await resolveLearnerId();
  await usingDatabase(db => db.transaction(tx =>
    target === "all" ? forgetAll(tx, learner) : forgetSkill(tx, learner, target)));
  revalidatePath("/memory");
  revalidatePath("/progress");
}
