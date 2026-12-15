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

export default varlockNextConfigPlugin()(nextConfig);
