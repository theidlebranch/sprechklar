import { DefaultChatTransport } from "ai";
import { SubmitTurn } from "../../../lib/schemas/text-practice";

export const practiceTransport = new DefaultChatTransport({
  prepareSendMessagesRequest({ id, body }) {
    return {
      api: `/api/sessions/${id}/turns`,
      headers: { Accept: "text/event-stream" },
      body: SubmitTurn.parse(body),
    };
  },
});
