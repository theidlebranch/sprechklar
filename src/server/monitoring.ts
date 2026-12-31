import { captureException, logger } from "@sentry/nextjs";
import { ModelTestError, PracticeError } from "./errors";

// Database and network error codes are safe; messages, SQL and parameters are not.
function diagnosticCodes(error: unknown) {
  const systemCodes = new Set(["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "ENOTFOUND", "EAI_AGAIN", "EPIPE", "ECONNABORTED"]);
  let current = error;
  let sqlState: string | undefined;
  let systemCode: string | undefined;
  const seen = new Set<unknown>();
  while (current && typeof current === "object" && !seen.has(current) && seen.size < 8) {
    seen.add(current);
    const item = current as { code?: unknown; cause?: unknown };
    if (typeof item.code === "string") {
      if (/^[0-9]{2}[A-Z0-9]{3}$/.test(item.code)) sqlState ??= item.code;
      if (systemCodes.has(item.code)) systemCode ??= item.code;
    }
    current = item.cause;
  }
  return { sqlState, systemCode };
}

export function reportFailure(error: unknown, message: "Practice request failed" | "Turn stream failed", operation: string) {
  const status = error instanceof PracticeError ? error.status : 500;
  if (status < 500) return;
  const code = error instanceof PracticeError ? error.code : "PRACTICE_UNAVAILABLE";
  const model = error instanceof ModelTestError ? error.diagnostics : undefined;
  logger.error(message, { status, code, ...model });
  captureException(error, { tags: { failureCode: code, operation, status, ...model, ...diagnosticCodes(error) } });
}

export function reportDatabaseHealthFailure(error: unknown) {
  captureException(error, { tags: { failureCode: "DATABASE_NOT_READY", operation: "health", status: 503, ...diagnosticCodes(error) } });
}

// Provider errors, validation messages and SQL exceptions can contain private text.
export function reportLearningFailure(
  stage: "validation" | "persistence" | "decision" | "report",
  counts: Record<string, number> = {},
  cause?: unknown,
) {
  const { sqlState, systemCode } = diagnosticCodes(cause);
  captureException(new Error(`Learning failure: ${stage}`), {
    tags: { stage, sqlState, systemCode }, extra: counts,
    fingerprint: ["learning", stage, sqlState ?? Object.keys(counts).filter(key => counts[key]).join(",")],
  });
}
