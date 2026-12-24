import { eq } from "drizzle-orm";
import { WeeklyGoal, LearnerProfile } from "../../../../lib/schemas/profile";
import { resolveLearnerId } from "../../../../server/access";
import { parseRequest, practiceResponse } from "../../../../server/conversation/http";
import { initialProfile } from "../../../../server/conversation/store";
import { usingDatabase } from "../../../../server/db/client";
import { profiles } from "../../../../server/db/schema";

export async function POST(request: Request) {
  return practiceResponse("settings.weekly", async () => {
    const learner = await resolveLearnerId();
    const weeklyGoal = await parseRequest(request, WeeklyGoal, "Enter a positive whole number.");
    await usingDatabase(db => db.transaction(async tx => {
      await tx.insert(profiles).values({ id: learner, profile: initialProfile("A1") }).onConflictDoNothing();
      const owned = eq(profiles.id, learner);
      const [row] = await tx.select().from(profiles).where(owned).for("update");
      if (!row) throw new Error("Missing practice profile");
      LearnerProfile.parse(row.profile);
      await tx.update(profiles).set({ profile: { ...row.profile, weeklyGoal } }).where(owned);
    }));
    return Response.json({ ok: true });
  });
}
