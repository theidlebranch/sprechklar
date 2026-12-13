import { turnStream } from "../../../../../server/conversation/turn-stream";
import { resolveLearnerId } from "../../../../../server/access";
import { SubmitTurn } from "../../../../../lib/schemas/text-practice";
import { parseRequest, practiceResponse } from "../../../../../server/conversation/http";
import { submitTurn } from "../../../../../server/conversation/store";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return practiceResponse(async () => {
    const { id } = await params;
    const learner = await resolveLearnerId();
    const input = await parseRequest(request, SubmitTurn);
    if (request.headers.get("accept")?.includes("text/event-stream")) {
      return turnStream(update => submitTurn(learner, id, input, update));
    }
    return Response.json({ turn: await submitTurn(learner, id, input) });
  });
}
