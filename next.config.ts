import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import { varlockNextConfigPlugin } from "@varlock/nextjs-integration/plugin";

const nextConfig: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: ["127.0.0.1"],
  outputFileTracingIncludes: { "/**": ["./curriculum/**/*.json"] },
  outputFileTracingExcludes: {
    "/*": ["./data/**/*"],
    "next-server": ["./data/**/*"],
  },
};

const configured = varlockNextConfigPlugin()(nextConfig);

export default process.env.NEXT_PUBLIC_SENTRY_DSN
  ? withSentryConfig(configured, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN,
      sourcemaps: { upload: Boolean(process.env.SENTRY_AUTH_TOKEN), delete: true },
      release: { create: Boolean(process.env.SENTRY_AUTH_TOKEN), finalize: Boolean(process.env.SENTRY_AUTH_TOKEN) },
      telemetry: false,
    })
  : configured;
