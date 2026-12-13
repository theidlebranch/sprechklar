export async function resolveLearnerId(): Promise<string> {
  // Private mode uses the existing profile. Resolve the signed-in profile here when accounts are introduced.
  return "local";
}
