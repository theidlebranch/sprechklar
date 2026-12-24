import { after } from "next/server";
import type { DraftUpdate } from "../../../../../server/conversation/engine";
import { turnStream } from "../../../../../server/conversation/turn-stream";
import { resolveLearnerId } from "../../../../../server/access";
import { SubmitTurn } from "../../../../../lib/schemas/text-practice";
import { parseRequest, practiceResponse } from "../../../../../server/conversation/http";
import { analyzePractice, submitTurn } from "../../../../../server/conversation/store";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return practiceResponse("sessions.turns", async () => {
    const { id } = await params;
    const learner = await resolveLearnerId();
    const input = await parseRequest(request, SubmitTurn);
    async function reply(update?: DraftUpdate) {
      const turn = await submitTurn(learner, id, input, update);
      if (turn.speaker === "partner" && turn.check.closed) {
        after(() => analyzePractice(learner, id, false).catch(() => undefined));
      }
      return turn;
    }
    if (request.headers.get("accept")?.includes("text/event-stream")) {
      return turnStream(reply);
    }
    return Response.json({ turn: await reply() });
  });
}
