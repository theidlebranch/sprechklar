import { FeedbackAction } from "../../../../../lib/schemas/feedback";
import { resolveLearnerId } from "../../../../../server/access";
import { parseRequest, practiceResponse } from "../../../../../server/conversation/http";
import { changeReport } from "../../../../../server/conversation/report-actions";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return practiceResponse("sessions.feedback", async () => {
    const input = await parseRequest(request, FeedbackAction, "Check the selected feedback and message.");
    const { id } = await params;
    await changeReport(await resolveLearnerId(), id, input);
    return Response.json({ ok: true });
  });
}
