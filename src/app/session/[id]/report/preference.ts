"use server";

import { eq, sql } from "drizzle-orm";
import { LearnerProfile } from "../../../../lib/schemas/profile";
import { resolveLearnerId } from "../../../../server/access";
import { usingDatabase } from "../../../../server/db/client";
import { profiles } from "../../../../server/db/schema";

export async function saveReportMode(value: string) {
  const mode = LearnerProfile.shape.reportMode.unwrap().parse(value);
  const learner = await resolveLearnerId();
  await usingDatabase(db => db.update(profiles).set({
    profile: sql`jsonb_set(${profiles.profile}, '{reportMode}', to_jsonb(${mode}::text))`,
  }).where(eq(profiles.id, learner)));
}
