import { resolveLearnerId } from "../../../server/access";
import { recordInteraction } from "../../../server/accounts";
import { hosted } from "../../../server/beta";
import { usingDatabase } from "../../../server/db/client";
import { practiceResponse } from "../../../server/conversation/http";

export async function POST() {
  return practiceResponse("activity", async () => {
    if (hosted()) {
      const learner = await resolveLearnerId();
      await usingDatabase(db => recordInteraction(db, learner));
    }
    return new Response(null, { status: 204 });
  });
}
