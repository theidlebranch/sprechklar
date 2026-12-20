import { grammarTopic } from "../../lib/grammar";
import { resolveLearnerId } from "../../server/access";
import { listCompletedPractice } from "../../server/conversation/store";
import { HistoryList } from "./history-list";
import "./history.css";

export async function SessionHistory() {
  const learner = await resolveLearnerId();
  const rows = await listCompletedPractice(learner).catch(() => null);
  if (!rows) return <p role="alert">History is temporarily unavailable. Try reloading this page.</p>;
  return <HistoryList sessions={rows.map(({ lesson, grammarId, focus, deleted, id, revision, endedAt, activeMs, count, total, completed }) => ({
    id, revision, endedAt, activeMs, count, total, completed, deleted,
    title: lesson.scenarioTitle, level: lesson.level,
    detail: deleted ? "Transcript deleted" : [
      focus && `Expression · ${focus}`,
      grammarId && `Grammar · ${grammarTopic(grammarId)?.title ?? grammarId}`,
    ].filter(Boolean).join(" · "),
  }))} />;
}
