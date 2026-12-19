import { afterEach, expect, test, vi } from "vitest";
import { googleProfile, hosted, invited } from "./beta";
import { resolveLearnerId } from "./access";

const auth = vi.hoisted(() => vi.fn());
vi.mock("./auth", () => ({ auth }));
afterEach(() => vi.unstubAllEnvs());

test("Google requires a verified address and an exact invitation", () => {
  const profile = { sub: "123", email: "tester@example.org", email_verified: true };
  expect(googleProfile.safeParse(profile).success).toBe(true);
  expect(googleProfile.safeParse({ ...profile, email_verified: false }).success).toBe(false);
  expect(invited(profile.email, "")).toBe(false);
  expect(invited(profile.email, "other@example.org, TESTER@example.org")).toBe(true);
  expect(invited(profile.email, "xtester@example.org")).toBe(false);
});

test("Vercel ignores local mode and requires a signed-in identity", async () => {
  vi.stubEnv("VERCEL", "1").stubEnv("APP_MODE", "local").stubEnv("BETA_EMAILS", "a@example.org");
  expect(hosted()).toBe(true);
  auth.mockResolvedValue(null);
  await expect(resolveLearnerId()).rejects.toMatchObject({ status: 401 });
  auth.mockResolvedValue({ user: { id: "123", email: "a@example.org" } });
  expect(await resolveLearnerId()).toBe("google:123");

});
