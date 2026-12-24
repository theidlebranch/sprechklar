import { after } from "next/server";
import { resolveLearnerId } from "../../../../../server/access";
import { z } from "zod";
import { parseRequest, practiceResponse } from "../../../../../server/conversation/http";
import { PracticeError } from "../../../../../server/errors";
import { analyzePractice, loadReport } from "../../../../../server/conversation/store";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return practiceResponse("sessions.analysis", async () => {
    const { revision } = await parseRequest(request, z.strictObject({ revision: z.int().nonnegative() }));
    const { id } = await params;
    const learner = await resolveLearnerId();
    const report = await loadReport(learner, id);
    if (!report || report.deleted) throw new PracticeError(404, "REPORT_NOT_FOUND", "This report was not found.");
    if (report.revision !== revision) throw new PracticeError(409, "REPORT_CHANGED", "Refresh the report and try again.");
    after(() => analyzePractice(learner, id, true, revision).catch(() => undefined));
    return Response.json({ accepted: true });
  });
}
