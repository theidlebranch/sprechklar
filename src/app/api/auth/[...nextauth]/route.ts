import { handlers } from "../../../../server/auth";
import { hosted } from "../../../../server/beta";

export function GET(request: Parameters<typeof handlers.GET>[0]) {
  return hosted() ? handlers.GET(request) : new Response(null, { status: 404 });
}
export function POST(request: Parameters<typeof handlers.POST>[0]) {
  return hosted() ? handlers.POST(request) : new Response(null, { status: 404 });
}
