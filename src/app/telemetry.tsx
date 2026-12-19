"use client";

import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

// Keep practice parameters, transcript anchors and session identifiers local.
export function routeOnly<T extends { url: string }>(event: T) {
  const url = new URL(event.url);
  const path = url.pathname.replace(/^\/session\/[^/]+/, "/session/[id]");
  return { ...event, url: url.origin + path };
}

export function Telemetry() {
  return <>
    <Analytics beforeSend={routeOnly} />
    <SpeedInsights beforeSend={routeOnly} />
  </>;
}
