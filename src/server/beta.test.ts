import { afterEach, expect, test, vi } from "vitest";
import { googleProfile, hosted, googleConfigured } from "./beta";
import { resolveLearnerId } from "./access";

const auth = vi.hoisted(() => vi.fn());
vi.mock("./auth", () => ({ auth }));
afterEach(() => vi.unstubAllEnvs());

test("Google sign-in accepts new addresses without a verification flag", () => {
  const profile = { sub: "123", email: "tester@example.org" };
  expect(googleProfile.safeParse(profile).success).toBe(true);
  expect(googleProfile.safeParse({ ...profile, email_verified: false }).success).toBe(true);
  expect(googleProfile.safeParse({ email: profile.email }).success).toBe(false);
  expect(googleProfile.safeParse({ sub: profile.sub }).success).toBe(false);
});

test("local development defaults to sign-in even without OAuth credentials", async () => {
  vi.stubEnv("APP_MODE", undefined).stubEnv("VERCEL", undefined).stubEnv("AUTH_GOOGLE_ID", undefined);
  expect(hosted()).toBe(true);
  expect(googleConfigured()).toBe(false);
  vi.stubEnv("APP_MODE", "local");
  expect(hosted()).toBe(false);
  await expect(resolveLearnerId()).resolves.toBe("local");
});

test("Vercel ignores local mode and requires a signed-in identity", async () => {
  vi.stubEnv("VERCEL", "1").stubEnv("APP_MODE", "local");
  expect(hosted()).toBe(true);
  auth.mockResolvedValue(null);
  await expect(resolveLearnerId()).rejects.toMatchObject({ status: 401 });
  auth.mockResolvedValue({ user: { id: "123", email: "a@example.org" } });
  expect(await resolveLearnerId()).toBe("google:123");
});
