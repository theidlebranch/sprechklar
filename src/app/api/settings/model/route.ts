import { ModelSettingsRequest, ModelSettingsResponse } from "../../../../lib/schemas/model-settings";
import { parseRequest, practiceResponse } from "../../../../server/conversation/http";
import { usingDatabase } from "../../../../server/db/client";
import { PracticeError } from "../../../../server/errors";
import { changeModelSettings } from "../../../../server/settings/model-settings";

export async function POST(request: Request) {
  return practiceResponse("settings.model", async () => {
    if (request.headers.get("sec-fetch-site") === "cross-site") {
      throw new PracticeError(403, "SETTINGS_FORBIDDEN", "Open Settings from the Sprechklar app.");
    }
    const input = await parseRequest(request, ModelSettingsRequest, "Check the selected models and API key. Remove any spaces inside the key.");
    const result = await usingDatabase((db) => changeModelSettings(db, input));
    return Response.json(ModelSettingsResponse.parse(result), { headers: { "Cache-Control": "no-store" } });
  });
}
