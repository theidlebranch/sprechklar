import { expect, test } from "vitest";
import { monitoring } from "./monitoring";

test("errors preserve stack locations without learner text or request data", () => {
  const event = monitoring.beforeSend({
    type: undefined, request: { url: "/session/private", data: "private" },
    extra: { token: "private" }, user: { email: "private" },
    breadcrumbs: [{ message: "private" }],
    contexts: { trace: { trace_id: "abc", span_id: "def", data: { sql: "private" } } },
    exception: { values: [{ type: "TypeError", value: "private", stacktrace: {
      frames: [{ filename: "https://example.org/_next/static/chunk.js?private", lineno: 42, vars: { text: "private" } }],
    } }] },
  });
  expect(JSON.stringify(event)).not.toContain("private");
  expect(event.exception?.values?.[0]?.stacktrace?.frames?.[0]?.lineno).toBe(42);
  expect(event.contexts?.trace?.trace_id).toBe("abc");
});

test("drop arbitrary logs and strip SQL and dynamic paths from spans", () => {
  expect(monitoring.beforeSendLog({ level: "info", message: "private" })).toBeNull();
  const span = monitoring.beforeSendSpan({
    trace_id: "abc", span_id: "def", name: "GET /session/private", start_timestamp: 1,
    is_segment: true, status: "ok", attributes: { "sentry.op": "http.server", "db.statement": "private" },
  });
  expect(JSON.stringify(span)).not.toContain("private");
  expect(span.name).toContain("http.server");
});


test("keeps only safe diagnostics through the final privacy filter", () => {
  const event = monitoring.beforeSend({
    type: undefined,
    tags: { failureCode: "PRACTICE_UNAVAILABLE", operation: "sessions.turns", status: 500,
      sqlState: "23505", systemCode: "ECONNRESET", secret: "private" },
    extra: { attempted: 2, private: "private", missingLabel: 1 },
    request: { url: "/session/private", data: "private" },
    exception: { values: [{ type: "Error", value: "private" }] },
  });
  expect(event.tags).toEqual({ failureCode: "PRACTICE_UNAVAILABLE", operation: "sessions.turns", status: 500,
    sqlState: "23505", systemCode: "ECONNRESET" });
  expect(event.extra).toEqual({ attempted: 2, missingLabel: 1 });
  expect(JSON.stringify(event)).not.toContain("private");
});

test("rejects unsafe diagnostic values and groups learning failures by safe stage", () => {
  const event = monitoring.beforeSend({ type: undefined,
    tags: { operation: "private", stage: "persistence", sqlState: "private", systemCode: "private", status: 999 },
    extra: { attempted: 2, missingQuote: "private" },
    exception: { values: [{ type: "Error", value: "private" }] },
  });
  expect(event.tags).toEqual({ stage: "persistence" });
  expect(event.extra).toEqual({ attempted: 2 });
  expect(event.fingerprint).toEqual(["learning", "persistence", "attempted"]);
  expect(JSON.stringify(event)).not.toContain("private");
});
