import { captureException, logger } from "@sentry/nextjs";
import { PracticeError } from "./errors";

export function reportFailure(error: unknown, message: "Practice request failed" | "Turn stream failed") {
  const status = error instanceof PracticeError ? error.status : 500;
  if (status < 500) return;
  const code = error instanceof PracticeError ? error.code : "PRACTICE_UNAVAILABLE";
  logger.error(message, { status, code });
  captureException(error, { tags: { failureCode: code } });
}

// Provider errors, validation messages and SQL exceptions can contain private text.
export function reportLearningFailure(
  stage: "catalogue" | "validation" | "extraction" | "persistence" | "decision" | "report",
  counts: Record<string, number> = {},
  cause?: unknown,
) {
  const error = cause instanceof Error && cause.cause ? cause.cause : cause;
  const code = error && typeof error === "object" && "code" in error ? error.code : null;
  const sqlState = typeof code === "string" && /^[0-9][A-Z0-9]{4}$/.test(code) ? code : undefined;
  captureException(new Error(`Learning failure: ${stage}`), {
    tags: { stage, sqlState }, extra: counts,
    fingerprint: ["learning", stage, sqlState ?? Object.keys(counts).filter(key => counts[key]).join(",")],
  });
}
