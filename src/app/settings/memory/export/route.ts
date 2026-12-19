import { resolveLearnerId } from "../../../../server/access";
import { learningHistory } from "../../../../server/memory";

export async function GET() {
  const observations = await learningHistory(await resolveLearnerId());
  return Response.json(
    { version: 1, observations },
    {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": 'attachment; filename="learning-memory.json"',
      },
    },
  );
}
