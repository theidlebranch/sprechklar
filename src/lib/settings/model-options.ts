export const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";

export const recommendedModel = {
  id: "deepseek/deepseek-v4.1-flash",
  label: "DeepSeek V4.1 Flash",
  reasoning: "none",
} as const;

/** Independent default for live, multi-label goal evaluation. */
export const decisionModel = {
  id: "google/gemini-3-flash-preview",
  label: "Gemini 3 Flash Preview",
  reasoning: "none",
} as const;

// Some providers count reasoning against the generated JSON allowance.
export function decisionMaxTokens(reasoning: string | null | undefined) {
  return reasoning === "none" ? 256 : 1024;
}
