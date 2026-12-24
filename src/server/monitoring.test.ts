import { expect, test, vi } from "vitest";
import { captureException, logger } from "@sentry/nextjs";
import { PracticeError } from "./errors";
import { practiceResponse } from "./conversation/http";
import { turnStream } from "./conversation/turn-stream";

vi.mock("@sentry/nextjs", () => ({
  captureException: vi.fn(),
  logger: { error: vi.fn(), info: vi.fn() },
}));

test("expected client mistakes stay out of Issues and server failures keep their original response", async () => {
  const request = (status: number) => practiceResponse("sessions", async () => {
    throw new PracticeError(status, "MODEL_REPLY_FAILED", "private");
  });
  expect((await request(400)).status).toBe(400);
  expect(captureException).not.toHaveBeenCalled();
  expect((await request(502)).status).toBe(502);
  expect(captureException).toHaveBeenCalledOnce();
  expect(logger.error).toHaveBeenCalledWith("Practice request failed", { status: 502, code: "MODEL_REPLY_FAILED" });
});

test("stream errors are reported even after the response has started", async () => {
  const error = new Error("private");
  const response = turnStream(async () => { throw error; });
  expect(await response.text()).toContain("PRACTICE_UNAVAILABLE");
  expect(captureException).toHaveBeenCalledWith(error, { tags: { failureCode: "PRACTICE_UNAVAILABLE", operation: "turn.stream", status: 500, sqlState: undefined, systemCode: undefined } });
  expect(logger.error).toHaveBeenCalledWith("Turn stream failed", { status: 500, code: "PRACTICE_UNAVAILABLE" });
});

test("learning diagnostics report safe codes without private SQL or learner content", async () => {
  const { reportLearningFailure } = await import("./monitoring");
  reportLearningFailure("persistence", { attempted: 2 }, Object.assign(new Error("private query"), { code: "23503" }));
  const [error, context] = vi.mocked(captureException).mock.calls.at(-1)!;
  expect(String(error)).not.toContain("private");
  expect(context).toMatchObject({ tags: {stage:"persistence", sqlState:"23503"}, extra:{attempted:2} });
});


test("reports safe codes from nested database causes without changing the response", async () => {
  const cause = Object.assign(new Error("private SQL and parameters"), { code: "23505" });
  const error = new Error("private wrapper", { cause });
  const response = await practiceResponse("sessions.turns", async () => { throw error; });
  expect(response.status).toBe(500);
  expect(captureException).toHaveBeenLastCalledWith(error, { tags: {
    failureCode: "PRACTICE_UNAVAILABLE", operation: "sessions.turns", status: 500,
    sqlState: "23505", systemCode: undefined,
  } });
  expect(await response.text()).not.toContain("private");
});


test("database health failures include a safe network code", async () => {
  const { reportDatabaseHealthFailure } = await import("./monitoring");
  const error = Object.assign(new Error("private connection string"), { code: "ECONNREFUSED" });
  reportDatabaseHealthFailure(error);
  expect(captureException).toHaveBeenLastCalledWith(error, { tags: {
    failureCode: "DATABASE_NOT_READY", operation: "health", status: 503,
    sqlState: undefined, systemCode: "ECONNREFUSED",
  } });
});
