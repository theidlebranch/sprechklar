// Some providers wrap an otherwise complete JSON document in a Markdown fence.
// Do not extract fragments from prose or accept a truncated document.
export function unwrapJson(raw: string) {
  const text = raw.trim();
  return /^```(?:json)?\s*([\s\S]*?)\s*```$/iu.exec(text)?.[1] ?? text;
}
