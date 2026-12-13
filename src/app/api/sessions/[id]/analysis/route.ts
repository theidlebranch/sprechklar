import { after } from "next/server";
import { resolveLearnerId } from "../../../../../server/access";
import { z } from "zod";
import { parseRequest, practiceResponse } from "../../../../../server/conversation/http";
import { PracticeError } from "../../../../../server/errors";
import { analyzePractice, loadReport } from "../../../../../server/conversation/store";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return practiceResponse(async () => {
    await parseRequest(request, z.strictObject({}));
    const { id } = await params;
    const learner = await resolveLearnerId();
    if (!await loadReport(learner, id)) throw new PracticeError(404, "REPORT_NOT_FOUND", "This report was not found.");
    after(() => analyzePractice(learner, id, true).catch(() => undefined));
    return Response.json({ accepted: true });
  });
}
