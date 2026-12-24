import { PersonalWord } from "../../../lib/schemas/manual-targets";
import { tokens } from "../../../lib/essentials";
import { eq } from "drizzle-orm";
import { LearnerProfile } from "../../../lib/schemas/profile";
import { resolveLearnerId } from "../../../server/access";
import { parseRequest, practiceResponse } from "../../../server/conversation/http";
import { initialProfile } from "../../../server/conversation/store";
import { usingDatabase } from "../../../server/db/client";
import { profiles } from "../../../server/db/schema";

export async function POST(request: Request) {
  return practiceResponse("words", async () => {
    const learner = await resolveLearnerId();
    const word = await parseRequest(request, PersonalWord, "Check the German expression and meaning.");
    await usingDatabase(db => db.transaction(async tx => {
      await tx.insert(profiles).values({ id: learner, profile: initialProfile("A1") }).onConflictDoNothing();
      const owned = eq(profiles.id, learner);
      const [row] = await tx.select().from(profiles).where(owned).for("update");
      if (!row) throw new Error("Missing practice profile");
      const { personalWords = [] } = LearnerProfile.parse(row.profile);
      const key = tokens(word.label).join(" ");
      const others = personalWords.filter(item => tokens(item.label).join(" ") !== key);
      await tx.update(profiles).set({ profile: { ...row.profile, personalWords: [word, ...others] } }).where(owned);
    }));
    return Response.json({ ok: true });
  });
}
