import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import SignIn from "./page";

const session = vi.hoisted(() => ({ auth: vi.fn(), signIn: vi.fn(), googleConfigured: vi.fn() }));
vi.mock("../../server/auth", () => session);
vi.mock("../../server/beta", () => ({ hosted: () => true, googleConfigured: session.googleConfigured }));

beforeEach(() => {
  vi.clearAllMocks();
  session.googleConfigured.mockReturnValue(true);
  session.auth.mockResolvedValue(null);
});

const searchParams = Promise.resolve({});

it("starts Google from the landing form without an intermediate dialog", async () => {
  const page = await SignIn({ searchParams });
  const html = renderToStaticMarkup(page);
  expect(html).toContain("Start practising");
  expect(html).not.toContain("<dialog");
  expect(html).toContain("<small>Google sign-in · OpenRouter key required</small>");
  expect(html).not.toContain("<details");
  await page.props.children.props.action();
  expect(session.signIn).toHaveBeenCalledWith("google", { redirectTo: "/" });
});

it("redirects signed-in learners to Today", async () => {
  session.auth.mockResolvedValue({ user: { id: "learner" } });
  await expect(SignIn({ searchParams })).rejects.toMatchObject({ digest: expect.stringContaining(";/;") });
});

it("shows a retry message after a failed sign-in", async () => {
  const page = await SignIn({ searchParams: Promise.resolve({ error: "AccessDenied" }) });
  expect(renderToStaticMarkup(page)).toContain("Google sign-in failed");
});

it("disables sign-in when Google is unavailable", async () => {
  session.googleConfigured.mockReturnValue(false);
  expect(renderToStaticMarkup(await SignIn({ searchParams }))).toContain("disabled");
});
