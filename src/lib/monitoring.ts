import type { ErrorEvent, Log, BrowserOptions } from "@sentry/nextjs";

type StreamedSpanJSON = Parameters<NonNullable<BrowserOptions["beforeSendSpan"]>>[0];

const messages = new Set([
  "Practice request completed", "Practice request failed", "Turn stream completed",
  "Turn stream failed", "Speech recognition failed", "Model usage write failed",
  "Database health check failed", "Practice network request failed",
]);

// Only preserve code locations. Inline scripts can use the current document URL.
function codeFile(path?: string) {
  const file = path?.split(/[?#]/)[0];
  return file && /\.[cm]?[jt]sx?$/.test(file) ? file.replace(/^.*\/\.next\//, "app:///.next/") : undefined;
}

// Group requests using known route segments, never the full URL or a learner ID.
function routeCategory(name: string) {
  const match = name.match(/(?:^|\s|https?:\/\/[^/]+)\/(api\/)?(sessions|session|conversations|activity|settings|health|words|auth|grammar|lessons|progress|history|signin)(?=[/?#]|$)/);
  if (!match) return undefined;
  const action = name.match(/\/(analysis|feedback|end|turns|simplify|report)(?=[?#]|$)/);
  return "/" + (match[1] ?? "") + match[2] + (action ? "/" + action[1] : "");
}

export const monitoring = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV,
  release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
  tracesSampleRate: process.env.NODE_ENV === "development" ? 1 : 0.1,
  sendDefaultPii: false,
  maxBreadcrumbs: 0,
  tracePropagationTargets: [/^\/api\//],
  beforeSend(event: ErrorEvent): ErrorEvent {
    const trace = event.contexts?.trace;
    const code = event.tags?.failureCode;
    const failure = typeof code === "string" && /^[A-Z_]+$/.test(code) ? code : "Application failure";
    return {
      type: undefined, event_id: event.event_id, timestamp: event.timestamp, level: event.level,
      platform: event.platform, environment: event.environment, release: event.release,
      contexts: trace ? { trace: { trace_id: trace.trace_id, span_id: trace.span_id } } : undefined,
      debug_meta: { images: event.debug_meta?.images?.flatMap(image => {
        const file = codeFile(image.code_file);
        return image.type === "sourcemap" && file ? [{ ...image, code_file: file }] : [];
      }) },
      exception: { values: event.exception?.values?.map(exception => ({
        type: exception.type && /^[A-Za-z]+Error$/.test(exception.type) ? exception.type : "Error",
        value: failure,
        mechanism: exception.mechanism && { type: exception.mechanism.type, handled: exception.mechanism.handled },
        stacktrace: { frames: exception.stacktrace?.frames?.map(frame => ({
          filename: codeFile(frame.filename), abs_path: codeFile(frame.abs_path),
          function: frame.function, lineno: frame.lineno, colno: frame.colno, in_app: frame.in_app,
        })) },
      })) },
    };
  },
  beforeSendLog(log: Log): Log | null {
    if (!messages.has(log.message)) return null;
    const { status, durationMs, code } = log.attributes ?? {};
    const attributes: Record<string, unknown> = {};
    if (typeof status === "number") attributes.status = status;
    if (typeof durationMs === "number") attributes.durationMs = durationMs;
    if (typeof code === "string" && /^[A-Z_]+$/.test(code)) attributes.code = code;
    return { level: log.level, message: log.message, attributes };
  },
  beforeSendSpan(span: StreamedSpanJSON): StreamedSpanJSON {
    const op = span.attributes["sentry.op"];
    const operation = typeof op === "string" && /^[a-z_.]+$/.test(op) ? op : "operation";
    const route = routeCategory(span.name);
    const name = route ? operation + " " + route : operation;
    return { ...span, name, attributes: { "sentry.op": operation }, links: undefined };
  },
};
