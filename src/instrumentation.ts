import * as Sentry from "@sentry/nextjs";
import { monitoring } from "./lib/monitoring";

export function register() {
  if (monitoring.dsn) Sentry.init(monitoring);
}

export const onRequestError = Sentry.captureRequestError;
