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

test.each([
  [400, "model"], [401, "credential"], [402, "credits"], [403, "forbidden"],
  [408, "timeout"], [429, "rate_limit"], [503, "unavailable"],
] as const)("model tests distinguish upstream %i from the app status", async (providerStatus, modelReason) => {
  const { testConnection } = await import("./settings/test-connection");
  const { recommendedModel, OPENROUTER_BASE_URL } = await import("../lib/settings/model-options");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: { message: "private" } }, { status: providerStatus })));
  try {
    const response = await practiceResponse("settings.model", async () => Response.json(await testConnection({
      model: recommendedModel.id, baseUrl: OPENROUTER_BASE_URL, key: "private", learner: "private",
      reasoning: recommendedModel.reasoning, publicOnly: false,
    }, "conversation")));
    expect(response.status).toBe(502);
    const diagnostics = { modelReason, providerStatus, modelId: recommendedModel.id, modelRole: "conversation" };
    expect(logger.error).toHaveBeenLastCalledWith("Practice request failed", { code: "MODEL_TEST_FAILED", status: 502, ...diagnostics });
    const [error, context] = vi.mocked(captureException).mock.calls.at(-1)!;
    expect(context).toMatchObject({ tags: { failureCode: "MODEL_TEST_FAILED", status: 502, ...diagnostics } });
    expect(JSON.stringify([error, context, await response.text()])).not.toContain("private");
  } finally {
    vi.unstubAllGlobals();
  }
});

test.each([
  ["conversation", { choices: [{ message: { content: "" }, finish_reason: "length" }] }, "token_limit"],
  ["goals", { choices: [{ message: { role: "assistant", content: '{"achieved":' }, finish_reason: "length" }] }, "token_limit"],
  ["goals", { choices: [{ message: { role: "assistant", content: null }, finish_reason: "length" }] }, "token_limit"],
  ["goals", { private: "malformed" }, "invalid_response"],
  ["conversation", { choices: [{ message: { content: null }, finish_reason: "stop" }] }, "empty"],
  ["conversation", { private: "malformed" }, "invalid_response"],
] as const)("identifies incomplete %s tests without logging provider output", async (role, payload, modelReason) => {
  const { testConnection } = await import("./settings/test-connection");
  const { modelOptions, OPENROUTER_BASE_URL } = await import("../lib/settings/model-options");
  const preset = modelOptions[role][0];
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(payload)));
  try {
    const response = await practiceResponse("settings.model", async () => Response.json(await testConnection({
      model: preset.id, baseUrl: OPENROUTER_BASE_URL, key: "private", learner: "private",
      reasoning: preset.reasoning, publicOnly: false,
    }, role)));
    const code = modelReason === "empty" ? "MODEL_TEST_EMPTY" : "MODEL_TEST_FAILED";
    const diagnostics = { modelReason, modelRole: role, modelId: preset.id };
    expect(logger.error).toHaveBeenLastCalledWith("Practice request failed", { code, status: 502, ...diagnostics });
    const [error, context] = vi.mocked(captureException).mock.calls.at(-1)!;
    expect(context).toMatchObject({ tags: { failureCode: code, ...diagnostics } });
    expect(JSON.stringify([error, context, await response.text()])).not.toContain("private");
  } finally {
    vi.unstubAllGlobals();
  }
});
