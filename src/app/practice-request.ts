import { z } from "zod";

export class PracticeRequestError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
  }
}

export async function postPractice<T>(path: string, input: unknown, schema: z.ZodType<T>, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const result: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const error = z.object({ code: z.string().optional(), message: z.string() }).safeParse(result);
    if (error.success) throw new PracticeRequestError(error.data.code ?? "", error.data.message);
    throw new Error("The request failed. Please try again.");
  }
  return schema.parse(result);
}
