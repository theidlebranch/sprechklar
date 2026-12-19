"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { resolveLearnerId } from "../../../server/access";
import { forgetMemory } from "../../../server/memory";

export async function forget(input: string) {
  const target = z.union([z.uuid(), z.literal("all")]).parse(input);
  await forgetMemory(await resolveLearnerId(), target === "all" ? undefined : target);
  revalidatePath("/settings/memory");
  revalidatePath("/progress");
}
