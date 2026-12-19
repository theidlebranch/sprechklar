import { z } from "zod";

// Only an explicit single-user development setup may bypass Google.
export function hosted() {
  return process.env.VERCEL === "1" || process.env.APP_MODE !== "local";
}

export function googleConfigured() {
  return Boolean(process.env.AUTH_SECRET && process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
}

export const googleProfile = z.object({
  email: z.string().email(), email_verified: z.boolean().optional(), sub: z.string().min(1),
});
