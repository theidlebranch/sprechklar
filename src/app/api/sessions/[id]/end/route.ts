import { after } from "next/server";
import { resolveLearnerId } from "../../../../../server/access";
import { z } from "zod";
import { parseRequest, practiceResponse } from "../../../../../server/conversation/http";
import { analyzePractice, endPractice } from "../../../../../server/conversation/store";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return practiceResponse("sessions.end", async () => {
    await parseRequest(request, z.strictObject({}));
    const { id } = await params;
    const learner = await resolveLearnerId();
    await endPractice(learner, id);
    after(() => analyzePractice(learner, id, false).catch(() => undefined));
    return Response.json({ ended: true });
  });
}
