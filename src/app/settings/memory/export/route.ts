import { resolveLearnerId } from "../../../../server/access";
import { usingDatabase } from "../../../../server/db/client";
import { exportMemory } from "../../../../server/memory-v1/storage";

export async function GET() {
  const learner = await resolveLearnerId();
  return Response.json(
    await usingDatabase(db => exportMemory(db, learner)),
    {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": 'attachment; filename="learning-memory.json"',
      },
    },
  );
}
