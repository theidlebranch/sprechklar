import { hosted } from "./beta";
import { PracticeError } from "./errors";

export async function resolveLearnerId(): Promise<string> {
  if (!hosted()) return "local";
  const { auth } = await import("./auth");
  const user = (await auth())?.user;
  if (!user?.id) {
    throw new PracticeError(401, "LOGIN_REQUIRED", "Sign in with an invited Google account.");
  }
  return `google:${user.id}`;
}
