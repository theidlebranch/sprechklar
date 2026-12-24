import { resolveLearnerId } from "../../../server/access";
import { StartPractice } from "../../../lib/schemas/text-practice";
import { parseRequest, practiceResponse } from "../../../server/conversation/http";
import { startPractice } from "../../../server/conversation/store";

export async function POST(request: Request) {
  return practiceResponse("sessions", async () => {
    const id = await startPractice(await resolveLearnerId(), await parseRequest(request, StartPractice));
    return Response.json({ id }, { status: 201 });
  });
}
