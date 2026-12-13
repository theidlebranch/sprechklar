import type { z } from "zod";
import { PracticeError } from "../errors";

export async function practiceResponse(work: () => Promise<Response>) {
  try {
    return await work();
  } catch (error) {
    if (error instanceof PracticeError) {
      return Response.json({ code: error.code, message: error.message }, { status: error.status });
    }
    return Response.json(
      { code: "PRACTICE_UNAVAILABLE", message: "Practice is temporarily unavailable. Try again." },
      { status: 500 },
    );
  }
}

export async function parseRequest<S extends z.ZodType>(request: Request, schema: S, message = "Check the selected lesson or the message and try again."): Promise<z.output<S>> {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    throw new PracticeError(415, "JSON_REQUIRED", "Send an application/json request.");
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) throw new PracticeError(400, "INVALID_REQUEST", message);
  return parsed.data;
}
