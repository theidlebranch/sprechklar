export const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";

export const recommendedModel = {
  id: "deepseek/deepseek-v4.1-flash",
  label: "DeepSeek V4.1 Flash",
  reasoning: "none",
} as const;

/** Cheap, fast classifier for live goal checks. The conversation model stays separate. */
export const decisionModel = {
  id: "google/gemini-2.5-flash-lite",
  label: "Gemini 2.5 Flash Lite",
  reasoning: "none",
} as const;

export const decisionMaxTokens = 256;
