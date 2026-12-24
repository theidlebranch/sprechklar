import { eq } from "drizzle-orm";
import { editSetups, EditSetup } from "../../../lib/schemas/open-practice";
import { LearnerProfile } from "../../../lib/schemas/profile";
import { resolveLearnerId } from "../../../server/access";
import { parseRequest, practiceResponse } from "../../../server/conversation/http";
import { initialProfile } from "../../../server/conversation/store";
import { usingDatabase } from "../../../server/db/client";
import { profiles } from "../../../server/db/schema";

export async function POST(request: Request) {
  return practiceResponse("conversations", async () => {
    const learner = await resolveLearnerId();
    const change = await parseRequest(request, EditSetup, "Check the topic, partner and level.");
    await usingDatabase(db => db.transaction(async tx => {
      await tx.insert(profiles).values({ id: learner, profile: initialProfile(change.setup.level) }).onConflictDoNothing();
      const owned = eq(profiles.id, learner);
      const [row] = await tx.select().from(profiles).where(owned).for("update");
      if (!row) throw new Error("Missing practice profile");
      const saved = LearnerProfile.parse(row.profile).savedConversations ?? [];
      const savedConversations = editSetups(saved, change);
      await tx.update(profiles).set({ profile: { ...row.profile, savedConversations } }).where(owned);
    }));
    return Response.json({ ok: true });
  });
}
