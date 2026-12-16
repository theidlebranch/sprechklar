// Insert one dictation take at a saved caret or selection.
export function insertDictation(draft: string, start: number, end: number, spoken: string) {
  const utterance = spoken.trim();
  if (!utterance) return { text: draft, caret: start };
  const prefix = draft.slice(0, start);
  const suffix = draft.slice(end);
  const lead = prefix.length > 0 && !/\s$/u.test(prefix) ? " " : "";
  const trail = suffix.length > 0 && !/^\s/u.test(suffix) ? " " : "";
  const text = prefix + lead + utterance + trail + suffix;
  return { text, caret: (prefix + lead + utterance).length };
}
