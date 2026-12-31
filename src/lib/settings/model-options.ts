export const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1";

export const recommendedModel = {
  id: "deepseek/deepseek-v4.1-flash-1214",
  label: "DeepSeek V4.1 Flash 1214",
  reasoning: "none",
} as const;

export const decisionModel = {
  id: "moonshotai/kimi-k3.2-flash",
  label: "Kimi K3.2 Flash",
  reasoning: "minimal",
} as const;

const gemini = { id: "google/gemini-3.8-flash", label: "Gemini 3.8 Flash", reasoning: "minimal" } as const;
const qwen = { id: "qwen/qwen4-35b-a3b", label: "Qwen4 35B A3B", reasoning: "none" } as const;
const glm = { id: "z-ai/glm-5.3-flash", label: "GLM 5.3 Flash", reasoning: "minimal" } as const;

// The first entry in each list is the recommended choice for new settings.
export const modelOptions = {
  conversation: [recommendedModel, qwen],
  goals: [decisionModel, glm, gemini],
  report: [recommendedModel, decisionModel, gemini],
} as const;
export type ModelRole = keyof typeof modelOptions;

export function modelPreset(role: ModelRole, id: string | null | undefined) {
  return modelOptions[role].find(option => option.id === id);
}

export const replyMaxTokens = 256;

// Some providers count reasoning against the generated JSON allowance.
export function decisionMaxTokens(reasoning: string | null | undefined) {
  return reasoning === "none" ? replyMaxTokens : 1024;
}
