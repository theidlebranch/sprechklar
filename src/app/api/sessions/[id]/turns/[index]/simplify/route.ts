import { resolveLearnerId } from "../../../../../../../server/access";
import { z } from "zod";
import { parseRequest, practiceResponse } from "../../../../../../../server/conversation/http";
import { PracticeError } from "../../../../../../../server/errors";
import { simplifyPartnerTurn } from "../../../../../../../server/conversation/store";

const TurnIndex = z.string().regex(/^(0|[1-9]\d*)$/).transform(Number).pipe(z.int().nonnegative().max(2147483647));

export async function POST(request: Request, { params }: { params: Promise<{ id: string; index: string }> }) {
  return practiceResponse("sessions.turns.simplify", async () => {
    await parseRequest(request, z.strictObject({}));
    const { id, index } = await params;
    const turnIndex = TurnIndex.safeParse(index);
    if (!turnIndex.success) throw new PracticeError(400, "INVALID_TURN_INDEX", "Choose a partner reply to simplify.");
    return Response.json({ text: await simplifyPartnerTurn(await resolveLearnerId(), id, turnIndex.data) });
  });
}
