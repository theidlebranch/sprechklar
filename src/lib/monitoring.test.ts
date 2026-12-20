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
