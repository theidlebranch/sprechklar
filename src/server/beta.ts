import { z } from "zod";

export function hosted() {
  return process.env.VERCEL === "1" || process.env.APP_MODE === "hosted";
}

export function invited(email: unknown, list = process.env.BETA_EMAILS) {
  return typeof email === "string" && z.email().safeParse(email).success &&
    !!list?.split(",").some(entry => entry.trim().toLowerCase() === email.toLowerCase());
}

export const googleProfile = z.object({
  email_verified: z.literal(true), email: z.email(), sub: z.string().min(1),
});
