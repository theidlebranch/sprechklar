"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { followUp } from "../lib/follow-up";
import { LearnerProfile } from "../lib/schemas/profile";
import { resolveLearnerId } from "../server/access";
import { learnerActivity } from "../server/activity";
import { loadCurriculum } from "../server/curriculum";
import { usingDatabase } from "../server/db/client";
import { profiles } from "../server/db/schema";

export async function setDismissed(key: string, hide: boolean) {
  const learner = await resolveLearnerId();
  if (typeof hide !== "boolean" || typeof key !== "string") return;
  const units = await loadCurriculum();
  await usingDatabase(async db => {
    const history = await learnerActivity(db, learner);
    if (!followUp(history, units).sequences.some(item => item.key === key)) return;
    await db.transaction(async tx => {
      const owned = eq(profiles.id, learner);
      const [row] = await tx.select().from(profiles).where(owned).for("update");
      if (!row) return;
      const profile = LearnerProfile.parse(row.profile);
      const keys = new Set(profile.dismissedPractice);
      if (hide) keys.add(key);
      else keys.delete(key);
      await tx.update(profiles).set({ profile: { ...row.profile, dismissedPractice: [...keys] } }).where(owned);
    });
  });
  revalidatePath("/", "layout");
}
